// Asks the browser which code runs in a page. Playwright can do this too, but it gets the text of each script again for each page.
// The app has 40 MB of them, so that was half of the time of a check.

// A short style sheet has no hash, and another one can have the same length.
const LONG = 4000;
const texts = new Map();
/** The text for this key, which only the first page asks for. */
function textOf(key, ask) {
  if (!texts.has(key)) texts.set(key,ask().catch(() => {texts.delete(key);}));
  return texts.get(key);
}

/** Starts at once. coverage: from createCoverage(). */
export async function watchPage(page, coverage) {
  const client = await page.context().newCDPSession(page),scripts = new Map(),sheets = new Map();
  client.on('Debugger.scriptParsed',({scriptId,hash,length}) => scripts.set(scriptId,textOf(hash + length,async () => (await client.send('Debugger.getScriptSource',{scriptId})).scriptSource)));
  client.on('CSS.styleSheetAdded',({header:{styleSheetId,length,startLine,startColumn}}) => {
    const key = length > LONG ? [length,startLine,startColumn].join() : page.url() + styleSheetId;
    sheets.set(styleSheetId,textOf(key,async () => (await client.send('CSS.getStyleSheetText',{styleSheetId})).text));
  });
  client.on('CSS.styleSheetRemoved',({styleSheetId}) => sheets.delete(styleSheetId));
  await Promise.all(['Debugger.enable','Profiler.enable','DOM.enable'].map(name => client.send(name)));
  await client.send('CSS.enable');
  await Promise.all([client.send('Debugger.setSkipAllPauses',{skip:true}),client.send('Profiler.startPreciseCoverage',{callCount:false,detailed:true}),client.send('CSS.startRuleUsageTracking')]);
  return {
    /** Before the page shows something else: a style sheet that is gone tells nothing any more. */
    async takeStyles() {
      const {coverage:rules} = await client.send('CSS.takeCoverageDelta'),used = Map.groupBy(rules.filter(({used}) => used),({styleSheetId}) => styleSheetId);
      for (const [id,text] of sheets) coverage.addStyles([{text:await text,ranges:(used.get(id) ?? []).map(({startOffset,endOffset}) => ({start:startOffset,end:endOffset}))}]);
    },
    /** Only once, at the end: the browser tells each part of a script one time. */
    async takeScripts() {
      const {result} = await client.send('Profiler.takePreciseCoverage');
      for (const {scriptId,functions} of result) coverage.addScripts([{source:await scripts.get(scriptId),functions}]);
    }
  };
}
