// Open Session in a new chat: the list of the chosen agent, a session that is open elsewhere, and the way of a session into
// this chat with its delays, failures and a cancellation. The agent host is played, real-agents.cjs has the real one.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {openNative} = require('./lib/native.cjs');

const DRAFT = 'Paint the masts';
const LONG = 'Why does the import of the price list stop after 5,000 rows, and can it go on from the last good row?';

// Runs in the page. host.hold: the methods whose answers wait for host.go(). host.fails: the reasons of failures, by method.
function playHost({LONG}) {
  const send = message => fromApp({type:'agents',message}),lines = {};
  const host = window.host = {asked:[],hold:new Set(),fails:{},open:[{session:'buoy',terminal:'t7'}],
    sessions:[{sessionId:'old',title:LONG,updatedAt:'2026-01-02T10:00:00.000Z'},{sessionId:'buoy',title:'Buoy colors',updatedAt:'2026-01-05T10:00:00.000Z'},
      {sessionId:'paint',title:'Lighthouse paint',updatedAt:'2026-01-04T10:00:00.000Z'},{sessionId:'none',title:null,updatedAt:'2026-01-03T10:00:00.000Z'}],
    waiting:[],go() {for (const answer of host.waiting.splice(0)) answer()}};
  function receive(message) {
    const {op,id} = message;
    if (op === 'join') send({op:'ready',agents:[{id:'pi',name:'Pi',options:[]},{id:'claude',name:'Claude Code',options:[]}],home:'/home/ada'});
    if (op === 'history') send({op,agent:message.agent,session:message.session,lines:lines[message.session] ?? []});
    if (op === 'page') send({op:'done',id,result:{updates:[],before:null}});
    if (op === 'open_sessions') send(host.fails.open_sessions ? {op:'error',id,message:host.fails.open_sessions} : {op:'done',id,result:host.open});
    if (op !== 'send' || !message.message.id) return;
    const {agent} = message,{method,params,id:request} = message.message,session = params.sessionId;
    host.asked.push([method,session ?? agent]);
    const line = (direction, content) => {
      const line = {time:new Date().toISOString(),agent,direction,message:content};
      if (session) (lines[session] ??= []).push(line);
      send({op:'line',agent,session,line});
    };
    const update = update => line('from_agent',{method:'session/update',params:{sessionId:session,update}});
    line('to_agent',message.message);
    function answer() {
      const reason = host.fails[method];
      if (reason) return line('from_agent',{id:request,error:{code:-32603,message:reason}});
      if (method === 'session/list') return line('from_agent',{id:request,result:{sessions:agent === 'pi' ? host.sessions : []}});
      if (method === 'session/resume') {
        update({sessionUpdate:'user_message',messageId:'q1',content:[{type:'text',text:'Which paint lasts?'}]});
        update({sessionUpdate:'agent_message',messageId:'a1',content:[{type:'text',text:'The red one.'}]});
        update({sessionUpdate:'state_update',state:'idle',stopReason:'end_turn'});
        update({sessionUpdate:'replay_complete',_meta:{'app.circus/history':{before:null}}});
      }
      line('from_agent',{id:request,result:method === 'session/new' ? {sessionId:'fresh'} : {}});
    }
    if (host.hold.has(method)) host.waiting.push(answer);
    else answer();
  }
  const {webview} = chrome,{postMessage} = webview;
  webview.postMessage = message => {
    postMessage(message);
    if (message.type === 'agents') setTimeout(receive,0,message.message);
  };
  receive({op:'join'});
}

const errors = [];
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  async function open(viewport = {width:1280,height:800}) {
    const page = await browser.newPage({viewport});
    page.setDefaultTimeout(15000);
    page.on('pageerror',error => errors.push(error.stack));
    await openNative(page,{agents:true});
    await page.evaluate(playHost,{LONG});
    const app = page.frameLocator('iframe:visible'),rows = app.locator('.pop-list .pop-row');
    await app.locator('#agent',{hasText:'Pi'}).waitFor();
    await app.locator('#input').click();
    await page.keyboard.type(DRAFT);
    return {page,app,rows,shot:name => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/open-session-${name}.png`}),button:app.locator('#openSession'),
      row:text => rows.filter({hasText:text}),
      host:run => page.evaluate(run),
      draft:async () => assert.match(await app.locator('body').evaluate(body => (body.querySelector('#rich')?.innerText ?? '')+body.querySelector('#input').value),new RegExp(DRAFT)),
      isNew:() => app.locator('body.home #openSession').waitFor(),
      asked:method => page.evaluate(method => host.asked.filter(([name]) => name === method).map(([,session]) => session),method)};
  }

  // The list, and a session that opens in this chat.
  {
    const {page,app,rows,row,button,host,draft,isNew,asked,shot} = await open();
    assert.deepEqual(await asked('session/list'),[],'a new chat asks no agent for its sessions');
    await host(() => {window.host.hold.add('session/list')});
    await button.click();
    await row('Asking Pi…').waitFor();
    await host(() => {window.host.hold.clear();window.host.go()});
    await row('Buoy colors').waitFor();
    const texts = await rows.allInnerTexts();
    assert.deepEqual(texts.map(text => text.split('\n')[0]),['Buoy colors','Lighthouse paint','Untitled session',LONG]);
    await shot('list');
    assert.match(texts[0],/Open in t7 · /);
    assert.doesNotMatch(texts[1],/Open in/);

    // The question comes first, and Escape keeps everything.
    await row('Buoy colors').click();
    const question = app.locator('.session-question');
    await question.getByText('is open in the terminal t7').waitFor();
    await shot('question');
    await page.keyboard.press('Escape');
    await question.waitFor({state:'detached'});
    assert.deepEqual(await asked('session/resume'),[]);

    // A cancelled session closes as soon as it is there.
    await host(() => {window.host.hold.add('session/resume')});
    for (const cancel of [() => page.keyboard.press('Escape'),() => app.locator('#opening button').click()]) {
      await page.keyboard.press('Control+o');
      await row('Lighthouse paint').click();
      await app.getByText('Opening the session…').waitFor();
      await page.waitForTimeout(700);
      await shot('opening');
      await cancel();
      await isNew();
      await draft();
    }
    assert.deepEqual(await asked('session/resume'),['paint'],'the second try waits for the same start');
    await host(() => {window.host.go()});
    await page.waitForTimeout(300);
    // The chat also closes the empty session that told it the models.
    assert.deepEqual((await asked('session/close')).filter(session => session !== 'fresh'),['paint']);
    await isNew();

    // A failure tells its reason, and the next try works. The keys work with a Russian layout too.
    await host(() => {window.host.hold.clear();window.host.fails['session/resume'] = 'The file is damaged'});
    await app.locator('body').evaluate(() => document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'щ',code:'KeyO',ctrlKey:true,bubbles:true,cancelable:true})));
    await page.keyboard.type('Buoy');
    await page.keyboard.press('Enter');
    await question.getByRole('button',{name:'Open Anyway'}).click();
    await app.locator('#status',{hasText:'Pi did not open the session: The file is damaged'}).waitFor();
    await isNew();
    await draft();
    await host(() => {window.host.fails = {}});
    await app.locator('#status').getByRole('button',{name:'Try again'}).click();
    await app.locator('#chat').getByText('The red one.').waitFor();
    await app.locator('#input').waitFor();
    await draft();
    assert.equal(await app.locator('body.home').count(),0);
    const tree = page.locator('#projects');
    assert.equal(await tree.getByText('Buoy colors').count(),1,'the session has the row of this chat');
    assert.equal(await tree.getByText('New chat',{exact:true}).count(),0,'no empty chat stays');

    // The next message goes to this session.
    await app.locator('#send').click();
    for (let left = 50; !(await asked('session/prompt')).length && left; left--) await page.waitForTimeout(100);
    assert.deepEqual(await asked('session/prompt'),['buoy']);

    // A running chat still lists all agents. A new one goes to the chat that has the session.
    await page.keyboard.press('Control+r');
    await app.getByPlaceholder('Search sessions in ').waitFor();
    await page.keyboard.press('Escape');
    await tree.locator('[data-action=chat]').first().click();
    await isNew();
    await page.waitForTimeout(500);
    await page.keyboard.press('Control+r');
    await row('In Circus').click();
    await app.locator('#chat').getByText('The red one.').waitFor();
    await page.close();
  }

  // Nothing there, no answer, and a host that does not know the terminals.
  {
    const {page,app,row,button,host} = await open();
    await host(() => {window.host.fails['session/list'] = 'No such folder'});
    await button.click();
    await row('Pi: No such folder').waitFor();
    await host(() => {window.host.fails = {open_sessions:'Unknown request open_sessions'}});
    await row('Try again').click();
    await row('Buoy colors').waitFor();
    assert.equal(await row('Open in').count(),0);
    await page.keyboard.press('Escape');
    await app.locator('#agent').click();
    await row('Claude Code').click();
    await button.click();
    await row('Claude Code has no earlier sessions in ~').waitFor();
    await page.close();
  }

  // The machine, the folder and the button are one plate, also with a long path and in a narrow window.
  for (const width of [1280,760,420,340]) {
    const {page,app,shot} = await open({width,height:760});
    for (const isLong of [false,true]) {
      if (isLong) await app.locator('#folder .path').evaluate(path => {path.textContent = '~/work/northern-harbor/website/packages/a-very-long-name'});
      const parts = await app.locator('.options').evaluate(options => ['machine','folder','openSession','agent','modelChip','levelChip'].map(id => options.querySelector('#'+id)).filter(part => part.offsetWidth).map(part => {
        const {left,right,top} = part.getBoundingClientRect(),style = getComputedStyle(part);
        return {id:part.id,left,right,top,round:[style.borderTopLeftRadius,style.borderTopRightRadius].map(parseFloat),clipped:part.scrollWidth > part.clientWidth + 1};
      }));
      const at = `${width}px${isLong ? ' with a long path' : ''}: ${JSON.stringify(parts)}`;
      const [machine,folder,button,agent] = parts;
      assert.ok([folder,button].every(({top}) => top === machine.top),at);
      assert.deepEqual([folder.left-machine.right,button.left-folder.right].map(Math.round),[1,1],at);
      assert.deepEqual([machine,folder,button].map(({round}) => round),[[6,0],[0,0],[0,6]],at);
      assert.ok(!button.clipped && !machine.clipped,at);
      const row = parts.slice(3);
      assert.deepEqual(row.map(({round}) => round),row.map((_,i) => [i ? 0 : 6,i === row.length-1 ? 6 : 0]),at);
      assert.ok(agent.top > machine.top || agent.left > button.right,at);
    }
    await shot(width);
    await page.close();
  }
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Open Session passed');
})().catch(error => {console.error(error,errors);process.exitCode = 1;process.exit()});
