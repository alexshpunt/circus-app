// The answers stay calm and quick: a page does not start again, a place keeps its height, and a file is read once.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const {reload} = require('./lib/native.cjs');
const FOLDER = '/home/ada/shop';
const drawing = (width,height) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#4678c8"/></svg>`;
const pageOf = name => `<h1>${name}</h1><button onclick="this.textContent=+this.textContent+1">0</button><div style="height:300px;background:#eee"></div>`;
const live = name => '```html live\n' + pageOf(name) + '\n```';
const PARAGRAPH = 'The **shop** keeps `each order` in a [file](src/pay.js:3), so nothing is lost when *the lamp* goes out.\n\n';
const LONG = Array.from({length:12},(_,i) => `## Part ${i + 1}\n\n${PARAGRAPH.repeat(3)}- one\n- two\n\n\`\`\`js\nconst part = ${i};\n\`\`\`\n\n<mark>${i}</mark>\n\n`).join('');
const FIRST = `![Plan](docs/plan.svg)\n\n![Report](report.html)\n\n${live('First')}\n\n![Code](src/pay.js:2-9)\n\nThe end of the first answer.`;

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1400,height:900}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  // Each start of a page in an answer, by its heading.
  const starts = {};
  await page.exposeFunction('started',name => {
    starts[name] = (starts[name] ?? 0) + 1});
  const disk = createDisk(FOLDER,{'docs/plan.svg':drawing(600,360),'report.html':pageOf('Report') + '<img src="docs/plan.svg">','src/pay.js':Array.from({length:20},(_,i) => 'line' + (i + 1) + '();').join('\n')});
  const time = new Date().toISOString();
  await page.addInitScript(() => {
    if (window.origin === 'null') addEventListener('DOMContentLoaded',() => window.started?.(document.querySelector('h1')?.textContent));
    window.shifts = [];
    new PerformanceObserver(list => {
      for (const {value,startTime} of list.getEntries()) shifts.push([Math.round(startTime),+value.toFixed(3)]);
    }).observe({type:'layout-shift',buffered:true});
  });
  await openWithDisks(page,{talks:{fast:[{from_user:true,text:'Show it',time},{from_user:false,text:FIRST,time}],other:[{from_user:true,text:'Hi',time},{from_user:false,text:'Hello',time}]},
    slowness:40,disks:{'':disk}});
  const client = await page.context().newCDPSession(page);
  await client.send('Performance.enable');
  const cost = async () => {
    const {metrics} = await client.send('Performance.getMetrics'),of = name => metrics.find(metric => metric.name === name).value * 1000;
    return {script:of('ScriptDuration'),style:of('RecalcStyleDuration'),layout:of('LayoutDuration'),all:of('TaskDuration')};
  };
  const reads = () => page.evaluate(() => asked.filter(({action}) => action === 'read').length);
  /** Runs the work, and gives what it cost and each height that the content of the chat had. */
  async function measure(name,work) {
    const [before,read,started] = [await cost(),await reads(),{...starts}];
    await work();
    const after = await cost(),report = {ms:Object.fromEntries(Object.keys(after).map(key => [key,Math.round(after[key] - before[key])])),reads:await reads() - read,
      starts:Object.fromEntries(Object.entries(starts).map(([key,value]) => [key,value - (started[key] ?? 0)]).filter(([,value]) => value))};
    console.log(name.padEnd(12),JSON.stringify(report));
    return report;
  }
  const watchHeights = app => app.locator('#chat').evaluate(() => {
    window.heights = [];
    window.watching = true;
    (function look() {
      const {scrollHeight} = document.querySelector('#chat');
      if (heights.at(-1) !== scrollHeight) heights.push(scrollHeight);
      if (watching) requestAnimationFrame(look);
    })();
  });
  const heightsOf = app => app.locator('#chat').evaluate(() => {
    watching = false;
    return heights;
  });
  const open = () => openChat(page,{title:'Fast',session:'fast',folder:FOLDER});
  const settle = () => page.waitForTimeout(700);
  let app,heights;

  async function started(pages,before) {
    for (const end = Date.now() + 8000; pages.some(name => starts[name] === before[name]);) {
      assert.ok(Date.now() < end,`not every page started: ${JSON.stringify(starts)}`);
      await page.waitForTimeout(20);
    }
  }
  async function show(name,pages) {
    const before = {...starts};
    return measure(name,async () => {
      await open();
      app = await appOf(page);
      await app.locator('.reply .response').first().waitFor();
      await watchHeights(app);
      await app.frameLocator('.reply-embed iframe').last().locator('h1').waitFor();
      await started(pages,before);
      await settle();
      heights = await heightsOf(app);
      console.log(name,'heights',JSON.stringify(heights));
    });
  }
  assert.deepEqual((await show('open',['First','Report'])).starts,{First:1,Report:1},'a page starts once');

  const tell = update => page.evaluate(update => tell('fast',update),update);
  const text = (messageId,text) => ({sessionUpdate:'agent_message_chunk',messageId,content:{type:'text',text}});
  await tell({sessionUpdate:'user_message',messageId:'u2',content:[{type:'text',text:'More'}]});
  await tell({sessionUpdate:'state_update',state:'running'});
  await tell({sessionUpdate:'tool_call_update',toolCallId:'c0',title:'Read',kind:'read',status:'in_progress',rawInput:{path:'a.js'}});
  const early = `Look first.\n\n${live('Early')}\n\n![Plan](docs/plan.svg)\n\n`;
  await tell(text('a1',early));
  await app.frameLocator('.reply-embed iframe').last().locator('h1',{hasText:'Early'}).waitFor();
  await settle();
  // The user works in the page while the agent goes on.
  const inside = page.frames().at(-1);
  await inside.locator('button').evaluate(button => {
    button.click();
    button.click();
  });
  // This step began before the page and ends after it, so its row comes above and the page moves.
  await measure('step above',async () => {
    await tell({sessionUpdate:'tool_call_update',toolCallId:'c0',status:'completed'});
    await settle();
  });
  await measure('stream',() => page.evaluate(async parts => {
    for (const part of parts) {
      tell('fast',{sessionUpdate:'agent_message_chunk',messageId:'a1',content:{type:'text',text:part}});
      await new Promise(resolve => setTimeout(resolve,16));
    }
  },LONG.match(/[\s\S]{1,24}/g)));
  await measure('many texts',() => page.evaluate(async text => {
    for (let i = 0; i < 40; i++) {
      tell('fast',{sessionUpdate:'agent_message',messageId:'b' + i,content:[{type:'text',text:'Text ' + i + '\n\n' + text}]});
      await new Promise(resolve => setTimeout(resolve,16));
    }
  },LONG));
  await measure('step',async () => {
    await tell({sessionUpdate:'tool_call_update',toolCallId:'c1',title:'Run',kind:'execute',status:'in_progress',rawInput:{command:'npm test'}});
    await settle();
    await tell({sessionUpdate:'tool_call_update',toolCallId:'c1',status:'completed'});
    await settle();
  });
  const again = await measure('same files',async () => {
    await tell(text('a3','![Report](report.html)\n\n![Plan](docs/plan.svg)\n\n'));
    await app.locator('.response').last().locator('.embed-media img').waitFor();
    await settle();
  });
  assert.equal(again.reads,0,'a file that did not change is read again');
  disk.write('report.html',pageOf('Newer'));
  await tell(text('a4','![Report](report.html)'));
  await app.frameLocator('.reply-embed iframe').last().locator('h1',{hasText:'Newer'}).waitFor();
  await settle();
  const last = await measure('last text',async () => {
    await tell(text('a2',`Done.\n\n${live('Last')}\n\n`));
    await app.frameLocator('.reply-embed iframe').last().locator('h1',{hasText:'Last'}).waitFor();
    await tell(text('a2','All is well.'));
    await settle();
  });
  assert.deepEqual(last.starts,{Last:1},'a text starts the pages before it again');
  const end = await measure('end',async () => {
    await tell({sessionUpdate:'state_update',state:'idle',stopReason:'end_turn'});
    await settle();
  });
  assert.deepEqual(end.starts,{},'the end of the work starts the pages again');
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/speed.png'});
  assert.equal(await inside.locator('button').textContent(),'2','the page started again');
  await reload(page);
  await page.evaluate(() => playApp({op:'join'}));
  await show('open again',['First']);
  assert.equal(heights.length,1,'an answer that was open before has its full height at once');
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Answers with files and pages stay calm.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
