// Stands in for windows/WebPages.cs and PageScript.cs: each browser tab of the app gets a real page of its own,
// with the script of the app in a separate world. The app and the site are two pages of the check.
const worldName = 'circus';

// Call it before openNative. `sites` has the page of each tab by its number, and look(page,options) takes a picture of one. database: see extension-database.cjs.
module.exports = async function hostSites(context,app,{database} = {}) {
  const sites = new Map(),places = new Map();
  let script = '',line = Promise.resolve();
  const answer = (id,event,data) => app.evaluate(message => fromApp(message),{type:'page',id,event,...data}).catch(() => {});

  async function open(id) {
    const page = await context.newPage(),client = await context.newCDPSession(page);
    let world = null,documents = 0;
    const run = (expression,rest) => client.send('Runtime.evaluate',{expression,contextId:world,...rest}).then(answer => {
      if (answer.exceptionDetails) console.error('Inside the site:',answer.exceptionDetails.exception?.description);
      return answer.result.value;
    });
    async function listen(frameId) {
      const {executionContextId:own} = await client.send('Page.createIsolatedWorld',{frameId,worldName});
      const number = ++documents;
      world = own;
      // In the Windows app the last request for the page before can land in the new one.
      run(`circus.next(${number - 1})`,{awaitPromise:true,returnByValue:true}).catch(() => {});
      try {
        while (world === own) for (const message of JSON.parse(await run(`circus.next(${number})`,{awaitPromise:true,returnByValue:true}))) {
          if (world === own) await answer(id,'site',{message});
        }
      } catch {
        if (world !== own) return;
        world = null;
        await answer(id,'silent');
      }
    }
    sites.set(id,{page,client,document:() => documents,signIn:(number,login) => run(`circus.signIn(${number},${JSON.stringify(login)})`,{returnByValue:true}),async tell(message) {if (world) await run(`circus.take(${JSON.stringify(message)})`).catch(() => {})}});
    client.on('Page.frameNavigated',({frame}) => {if (!frame.parentId) listen(frame.id)});
    await client.send('Page.enable');
    await client.send('Page.addScriptToEvaluateOnNewDocument',{source:script,worldName});
    const state = async loading => answer(id,'state',{url:page.url(),title:await page.title().catch(() => ''),loading,back:false,forward:false});
    page.on('framenavigated',frame => {if (frame === page.mainFrame() && !page.url().startsWith('chrome-error:')) state(true)});
    page.on('load',() => {if (!page.url().startsWith('chrome-error:')) state(false)});
  }
  const ops = {
    // A page that does not load keeps its address, as in a web view.
    go:({page},{url},id) => page.goto(url,{waitUntil:'commit'}).catch(() => answer(id,'state',{url,title:url,loading:false,failed:true,back:false,forward:false})),
    reload:({page}) => page.reload(),
    tell:(site,{message}) => site.tell(message),
    close:({page}) => page.close(),
    async place({page},place) {
      if (place.box) await page.setViewportSize({width:place.box.width,height:place.box.height});
    },
    async picture({client},_,id) {
      const {data} = await client.send('Page.captureScreenshot',{format:'webp',quality:88});
      await answer(id,'picture',{url:'data:image/webp;base64,' + data});
    }
  };
  await app.exposeBinding('toHost',async (_,message) => {
    if (message.type === 'databases') {
      const reply = await database.run(message.statements).then(result => ({result}),error => ({error:error.message}));
      await app.evaluate(message => fromApp(message),{type:'databases',id:message.id,...reply}).catch(() => {});
    }
    if (message.type !== 'page') return;
    const {id,op} = message;
    if (op === 'script') script = message.source;
    if (op === 'place') places.set(id,message);
    line = line.then(() => op === 'open' ? open(id) : ops[op]?.(sites.get(id),message,id)).catch(error => console.error(op,error.message));
  });
  // The browser takes one picture of a page at a time, and none while the page gets another size. So the check waits in the line of the app.
  const look = (page,options) => {
    const picture = line.then(() => page.screenshot(options));
    line = picture.catch(() => {});
    return picture;
  };
  return {sites,places,look};
};
