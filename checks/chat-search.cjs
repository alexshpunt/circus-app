// The search over all chats, in the open chat and its way from one to the other. The first part plays the agent host with
// a long chat, a short one and the sessions of the agent. The second part looks at the samples of the prototype.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {chooseIn} = require('./lib/projects.cjs');
const {openNative} = require('./lib/native.cjs');
const {pathToFileURL} = require('node:url');

const shots = process.env.SHOTS;
const LONG = 'Harbor plan',SHORT = 'Ferry times',TURNS = 30,PART = 10;

// Runs in the page. The host has the chats `long` and `short`, and the agent has one session more.
function playHost({TURNS,PART}) {
  const text = text => [{type:'text',text}];
  // Another agent writes while this one works on turn 28.
  const BUOY = 'Content 28',FROM_AGENT = '<circus from="t7 Harbor master">The buoy needs paint</circus>';
  const filler = Array.from({length:8},(_,n) => `Paragraph ${n}.`).join('\n\n');
  const longTurn = n => [`Question ${n}`,`Answer ${n}${n === 3 ? ' about the lighthouse keeper' : ''}${n === 27 ? ' about the **light**house door' : ''}\n\n${filler}`,n === 28 ? BUOY : `Content ${n}${n === 5 ? ' of the rope locker' : ''}`];
  const talks = {
    long:Array.from({length:TURNS},(_,n) => longTurn(n)),
    // Agents closed these two. The second one closed on an older host.
    scout:[['Look for a lamp','The harbor shop has a lantern.','catalog']],
    nameless:[['Count the ropes','There are nine lanterns too.','stock']],
    short:[['When does the ferry go?','At nine, next to the lighthouse.','timetable']]
  };
  const updatesOf = (session, from, to) => talks[session].slice(from,to).flatMap(([user,agent,output],index) => {
    const n = from+index;
    return [
      {sessionUpdate:'user_message',messageId:'u'+n,content:text(user)},
      {sessionUpdate:'tool_call_update',toolCallId:'t'+n,title:'read',kind:'read',status:'completed',rawInput:{path:`file-${n}.txt`},content:[{type:'content',content:text(output)[0]}]},
      ...(output === BUOY ? [{sessionUpdate:'user_message',messageId:'m'+n,content:text(FROM_AGENT)}] : []),
      {sessionUpdate:'agent_message',messageId:'a'+n,content:text(agent)}
    ].map((update,second) => ({...update,_meta:{'app.circus/time':new Date(Date.UTC(2026,0,5,9,n,second)).toISOString()}}));
  });
  const numberOf = id => Number(id.match(/\d+$/)[0]);
  const partOf = (session, before) => {
    const end = before ? numberOf(before) : talks[session].length,start = Math.max(0,end-PART);
    return {updates:updatesOf(session,start,end),before:start ? `messageId/u${start}` : null};
  };
  // As the host does: every word must be in the text of one item, and the newest item is the first.
  function find({words,messages,steps,limit,sessions}) {
    return sessions.map(({agent,session,before}) => {
      const hits = [],end = before ? numberOf(before) : Infinity;
      let places = 0;
      for (const [n,[user,answer,output]] of (talks[session] ?? []).entries()) if (n < end) {
        for (const [from,id,body,isWanted] of [['user','u'+n,user,messages],['step','t'+n,`file-${n}.txt ${output}`,steps],...(output === BUOY ? [['circus','m'+n,FROM_AGENT,messages]] : []),['agent','a'+n,answer.replaceAll('*',''),messages]]) {
          const lower = body.toLowerCase();
          if (!isWanted || !words.every(word => lower.includes(word.toLowerCase()))) continue;
          places += words.reduce((sum,word) => sum+lower.split(word.toLowerCase()).length-1,0);
          hits.unshift({id,from,quote:body.replace(/\s+/g,' ').slice(0,120),time:new Date(Date.UTC(2026,0,5,9,n)).toISOString()});
        }
      }
      return {agent,session,count:hits.length,places,hits:hits.slice(0,limit)};
    }).filter(({count}) => count);
  }
  const send = message => fromApp({type:'agents',message});
  window.asked = [];
  window.answered = [];
  window.resumed = [];
  // The list of the host and the news about it.
  let closed = [{agent:'pi',session:'scout',time:'2026-01-05T10:00:00Z',title:'Lamp scout',folder:'~',owner:{agent:'pi',session:'long'}},{agent:'pi',session:'nameless',time:'2026-01-04T10:00:00Z',title:null,folder:null,owner:null}];
  const tellClosed = () => send({op:'ready',agents:[{id:'pi',name:'Pi',options:[]}],folders:['~'],helpers:[],closed:closed.map(({agent,session}) => ({agent,session}))});
  window.playApp = message => {
    if (message.op === 'join') tellClosed();
    if (message.op === 'closed_chats') send({op:'done',id:message.id,result:closed});
    if (message.op === 'history') send({op:'history',agent:'pi',session:message.session,lines:[]});
    if (message.op === 'page') send(window.pageFails ? {op:'error',id:message.id,message:window.pageFails} : {op:'done',id:message.id,result:talks[message.session] ? partOf(message.session,message.before) : {updates:[],before:null}});
    if (message.op === 'chat_in') {
      const session = {t7:'short',t8:'long'}[message.terminal];
      send(session ? {op:'done',id:message.id,result:{agent:'pi',session,title:null}} : {op:'error',id:message.id,message:'The terminal is gone'});
    }
    if (message.op === 'address') send(window.noAddress ? {op:'error',id:message.id,message:window.noAddress} : {op:'done',id:message.id,result:{short:'t7',long:'t8'}[message.session]});
    if (message.op === 'search') {
      asked.push(message.search);
      if (window.holds && message.search.limit > 10) return window.refuse = () => send({op:'error',id:message.id,message:'It ended'});
      send(window.refuses ? {op:'error',id:message.id,message:window.refuses} : {op:'done',id:message.id,result:find(message.search)});
    }
    if (message.op !== 'send' || !message.message.id) return;
    const {id,method,params} = message.message,session = params.sessionId ?? 'empty';
    const line = (direction, message) => send({op:'line',agent:'pi',session,line:{time:new Date().toISOString(),agent:'pi',direction,message}});
    const update = update => line('from_agent',{method:'session/update',params:{sessionId:session,update}});
    line('to_agent',message.message);
    if (method === 'session/list') return line('from_agent',window.listFails ? {id,error:{code:-32000,message:window.listFails}}
      : {id,result:{sessions:[{sessionId:'stored',title:'Lighthouse paint',cwd:params.cwd,updatedAt:'2026-01-04T10:00:00.000Z'},{sessionId:'long',title:'Lighthouse twice',cwd:params.cwd}]}});
    if (method === 'session/resume') {
      resumed.push(session);
      if (closed.some(chat => chat.session === session)) {
        closed = closed.filter(chat => chat.session !== session);
        tellClosed();
      }
      const {updates,before} = talks[session] ? partOf(session) : {updates:[],before:null};
      updates.forEach(update);
      update({sessionUpdate:'replay_complete',_meta:{'app.circus/history':{before}}});
    }
    if (method === 'session/prompt') {
      update({sessionUpdate:'user_message',messageId:'new'+id,content:params.prompt});
      // A chat that works asks before it goes to the archive.
      update({sessionUpdate:'state_update',state:'idle',stopReason:'end_turn'});
    }
    const told = line('from_agent',{id,result:method === 'session/new' ? {sessionId:'empty'} : {}});
    if (method === 'session/prompt') Promise.resolve(told).then(() => answered.push(params.prompt[0].text));
  };
}

let failed;
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH}),errors = [];
  async function open(viewport = {width:1280,height:800}) {
    const page = await browser.newPage({viewport});
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.stack));
    const $ = selector => page.locator('#projects '+selector),chat = page.frameLocator('iframe:visible'),at = selector => chat.locator(selector);
    return {page,$,at,key:name => page.keyboard.press(name),
      field:$('.finder input[type=text]'),own:at('#chatFind input[type=text]'),
      shot:name => shots && page.screenshot({path:`${shots}/search-${name}.png`}),
      count:async text => {
        for (let left = 40; await at('#chatFind .count').textContent() !== text && left; left--) await page.waitForTimeout(100);
        assert.equal(await at('#chatFind .count').textContent(),text);
      }};
  }
  // The buttons keep the gap of a row to every edge of the field.
  async function measure(place, names) {
    const all = await place.locator('.find-field').boundingBox();
    assert.equal(all.height,34);
    let right = all.x+all.width;
    for (const name of names) {
      const box = await place.locator(name).boundingBox();
      assert.deepEqual([box.width,box.height,box.y-all.y,right-box.x-box.width].map(Math.round),[26,26,4,4],name);
      right = box.x;
    }
  }
  // The text that is orange, and whether the user sees it.
  const current = at => at('body').evaluate(async () => {
    await new Promise(resolve => setTimeout(resolve,300));
    const [range] = CSS.highlights.get('found-now') ?? [];
    if (!range) return null;
    const box = range.getBoundingClientRect(),area = document.querySelector('#chat').getBoundingClientRect();
    return {text:range.toString(),turn:range.startContainer.parentElement.closest('.turn')?.textContent.match(/(?:Question|Answer) (\d+)/)?.[1],isSeen:box.top >= area.top && box.bottom <= area.bottom};
  });

  async function openPlayed(viewport) {
    const app = await open(viewport),{page} = app;
    await openNative(page,{agents:true});
    await page.evaluate(playHost,{TURNS,PART});
    await page.evaluate(() => {
      const {webview} = chrome,{postMessage} = webview;
      webview.postMessage = message => {
        postMessage(message);
        if (message.type === 'agents') setTimeout(playApp,0,message.message);
      };
      playApp({op:'join'});
    });
    const openChat = async (title, session, text) => {
      await page.evaluate(({title,session}) =>
        runner.openStored(document.querySelector('iframe').contentWindow,{title,real:{session},state:{harness:'pi',folder:'~'}}),{title,session});
      await app.at('#chat').getByText(text).waitFor();
    };
    return {...app,openChat};
  }

  // All chats of a real host.
  {
    const {page,$,at,key,field,shot,openChat} = await openPlayed();
    // An empty chat has nothing to search, so the keys go to all chats.
    await at('#input').click();
    await key('Control+f');
    await $('.finder input:focus').waitFor();
    await openChat(SHORT,'short','At nine');
    await openChat(LONG,'long','Question 29');
    assert.equal(await at('#chat .turn').count(),PART);

    // A short chat goes to the archive. The search finds it there.
    const row = $('#tree .row').filter({hasText:SHORT});
    await chooseIn(row,'Archive');
    await row.waitFor({state:'detached'});

    await at('#input').click();
    await key('Control+Shift+f');
    await $('.finder input:focus').waitFor();
    await page.keyboard.type('lighthouse');
    const quotes = $('#found .hits [data-hit]');
    await quotes.nth(2).waitFor();
    assert.deepEqual((await quotes.allTextContents()).map(words => words.replace(/ Paragraph.*/,'')),
      ['Agent: At nine, next to the lighthouse.','Agent: Answer 27 about the lighthouse door','Agent: Answer 3 about the lighthouse keeper']);
    assert.equal(await $('#found mark').first().textContent(),'lighthouse');
    assert.deepEqual(await $('#found .word').filter({hasText:'Archive'}).count(),1);
    // The session of a chat is not told twice.
    await $('#found [data-stored]').waitFor();
    assert.deepEqual(await $('#found [data-stored] .name').allTextContents(),['Lighthouse paint']);
    assert.equal(await $('#tree').isVisible(),false);
    await measure($('.finder'),['.find-options','.clear']);
    await shot('all');

    // The place is in a part that does not come, and then it does.
    await page.evaluate(() => {window.pageFails = 'The line is broken'});
    await quotes.nth(2).click();
    await at('#toast').getByText('The line is broken').waitFor();
    await page.waitForTimeout(200);
    assert.match(await at('#toast').textContent(),/The line is broken/,'the reason stays');
    await page.evaluate(() => {window.pageFails = ''});
    await quotes.nth(2).click();
    await at('#chat').getByText('about the lighthouse keeper').waitFor();
    assert.deepEqual(await current(at),{text:'lighthouse',turn:'3',isSeen:true});
    assert.equal(await quotes.count(),3,'the results stay');
    // The word of this place is half bold.
    await quotes.nth(1).click();
    assert.deepEqual(await current(at),{text:'lighthouse',turn:'27',isSeen:true});
    await shot('place');

    // A message of another agent stands between the steps and tells who wrote it.
    await field.fill('buoy');
    await quotes.filter({hasText:'Harbor master: The buoy needs paint'}).click();
    assert.deepEqual(await current(at),{text:'buoy',turn:'28',isSeen:true});
    await field.fill('lighthouse');
    await quotes.nth(2).waitFor();

    // The arrows walk, Escape goes back to the field, empties it and returns to the chat.
    await field.click();
    await key('ArrowDown');
    await key('ArrowDown');
    assert.match(await $('.hits button:focus').textContent(),/At nine/);
    await key('Escape');
    await $('.finder input:focus').waitFor();
    await key('Escape');
    assert.equal(await field.inputValue(),'');
    await $('#tree').waitFor();
    assert.equal(await current(at),null,'the marks go with the search');
    await key('Escape');
    await at('#input:focus').waitFor();

    // The archived chat is only shown, until the user restores it.
    await field.fill('ferry');
    await $('#found .hits [data-hit]').first().click();
    await at('#restoreChat').waitFor();
    assert.equal((await current(at)).text,'ferry');
    assert.equal(await $('#found .word').filter({hasText:'Archive'}).count(),1);
    assert.equal(await at('#actToggle:focus').count(),0,'the panel took the focus');
    await shot('archived');
    await at('#restoreChat').click();
    await at('#restoreChat').waitFor({state:'hidden'});
    assert.equal(await $('#found .word').filter({hasText:'Archive'}).count(),0);
    await field.fill('');
    await row.waitFor();
    // A message restores it too.
    await chooseIn(row,'Archive');
    await row.waitFor({state:'detached'});
    await field.fill('ferry');
    await $('#found .hits [data-hit]').first().click();
    await at('#restoreChat').waitFor();
    await at('#input').fill('And back?');
    await key('Enter');
    await at('#restoreChat').waitFor({state:'hidden'});
    await field.fill('');
    await row.waitFor();
    // With the tree in sight, a message leaves the focus in its field, and a press in the archive restores the chat too.
    const showFromArchive = async after => {
      // The agent of the last message has to be done, or the archive asks first.
      await page.waitForFunction(text => answered.includes(text),after);
      await chooseIn(row,'Archive');
      await row.waitFor({state:'detached'});
      await field.fill('ferry');
      await $('#found .hits [data-hit]').first().click();
      await at('#restoreChat').waitFor();
      await field.fill('');
      await $('#tree').waitFor();
    };
    await showFromArchive('And back?');
    await at('#input').fill('Still here?');
    await key('Enter');
    await row.waitFor();
    assert.equal(await at('#input:focus').count(),1,'the message field keeps the focus');
    await showFromArchive('Still here?');
    await $('#tree .row').filter({hasText:'Archive'}).locator('.primary').click();
    await row.locator('.primary').click();
    await at('#restoreChat').waitFor({state:'hidden'});

    // All quotes of a chat, until the search changes.
    await field.fill('answer');
    await $('#found [data-more]').filter({hasText:'28 more'}).click();
    await quotes.nth(TURNS-1).waitFor();
    await $('.finder .find-options').click();
    await $('.find-settings [data-part=names]').click();
    await $('#found [data-more]').filter({hasText:'28 more'}).waitFor();
    assert.equal(await quotes.count(),2);
    // The request of an earlier search fails late. The new one does not tell it.
    await key('Escape');
    await page.evaluate(() => {window.holds = true});
    await $('#found [data-more]').filter({hasText:'28 more'}).click();
    await page.waitForFunction(() => window.refuse);
    await page.evaluate(() => {window.holds = false});
    await $('.finder .find-options').click();
    await $('.find-settings [data-part=names]').click();
    await $('#found [data-more]').filter({hasText:'28 more'}).waitFor();
    await page.evaluate(() => refuse());
    await page.waitForTimeout(200);
    assert.doesNotMatch(await at('#toast').textContent(),/It ended/);
    // A press in the chat closes the choice.
    await at('#input').click();
    await $('.find-settings').waitFor({state:'hidden'});

    // Nothing found, and the steps are not searched yet.
    await field.fill('rope locker');
    await $('#found [data-everywhere]').click();
    await quotes.first().waitFor();
    assert.match(await quotes.first().textContent(),/^Step: file-5\.txt/);
    assert.match(await $('.find-note').textContent(),/^Everything/);
    await $('[data-reset]').click();
    await $('#found [data-everywhere]').waitFor();

    // The host fails, then answers.
    await page.evaluate(() => {window.refuses = 'The disk is full'});
    await field.fill('ferry');
    await $('#found').getByText('This computer was not searched: The disk is full').waitFor();
    assert.equal(await $('#found [data-hit]').count(),1,'the names are searched without the host');
    await shot('failed');
    await page.evaluate(() => {window.refuses = ''});
    await $('#found [data-again]').click();
    await quotes.first().waitFor();
    assert.equal(await $('#found [data-again]').count(),0);
    await field.fill('');

    await page.close();
  }
  // The chats that agents closed. A look at one starts no agent, and Restore does.
  {
    const {page,$,at,field,shot,openChat} = await openPlayed();
    await openChat(LONG,'long','Question 29');
    const words = $('#found .word'),results = $('#found .row.topic .name'),quotes = $('#found .hits [data-hit]');
    const resumed = () => page.evaluate(() => resumed.filter(session => session !== 'long'));
    await field.fill('lantern');
    await quotes.nth(1).waitFor();
    assert.deepEqual(await results.allTextContents(),['Lamp scout','Closed chat']);
    assert.deepEqual(await words.allTextContents(),['Closed','Closed']);
    await quotes.first().click();
    await at('#chat').getByText('The harbor shop').waitFor();
    assert.equal((await current(at)).text,'lantern');
    await at('#restoreChat').waitFor();
    await shot('closed');
    // The name finds one, but not the word that stands for a name.
    await field.fill('closed chat');
    await $('#found .empty').first().waitFor();
    assert.equal(await results.count(),0);
    await field.fill('lamp scout');
    await results.first().waitFor();
    assert.deepEqual(await results.allTextContents(),['Lamp scout']);

    // It has no row, also not in the archive.
    await field.fill('');
    await $('#tree .row',{hasText:LONG}).first().waitFor();
    assert.equal(await $('#tree .row').filter({hasText:/Lamp scout|Archive/}).count(),0);
    assert.equal(await page.evaluate(() => JSON.stringify(document.querySelector('iframe').contentWindow.demo.projects.rows()).includes('Lamp scout')),false,'other windows do not get it');
    assert.deepEqual(await resumed(),[],'a look starts no agent');

    await at('#restoreChat').click();
    await $('#tree .row').filter({hasText:'Lamp scout'}).waitFor();
    await page.waitForFunction(() => resumed.includes('scout'));
    await page.waitForFunction(() => JSON.stringify(document.querySelector('iframe').contentWindow.demo.projects.rows()).includes('Lamp scout'));
    assert.equal(await at('#chat').getByText('The harbor shop').count(),1);

    // A message brings back the other one.
    await field.fill('lantern');
    await quotes.nth(1).waitFor();
    assert.deepEqual(await words.allTextContents(),['Closed']);
    await quotes.filter({hasText:'nine lanterns'}).click();
    await at('#chat').getByText('nine lanterns').waitFor();
    await at('#input').fill('And now?');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => answered.includes('And now?'));
    await field.fill('');
    await $('#tree .row').filter({hasText:'Closed chat'}).waitFor();
    assert.deepEqual(await resumed(),['scout','nameless'],'each agent starts once');
    await page.close();
  }
  // The address of an agent, from the menu of its chat into the search. Another chat mentions it.
  {
    const {page,$,at,key,field,shot,openChat} = await openPlayed();
    await page.context().grantPermissions(['clipboard-read','clipboard-write']);
    await openChat(SHORT,'short','At nine');
    await openChat(LONG,'long','Question 29');
    const row = page.locator('.sidebar-menu.show').getByRole('menuitem',{name:'Copy Address'});
    const openMenu = () => $('#tree .row').filter({hasText:SHORT}).click({button:'right'});
    const copy = async () => {
      await openMenu();
      await row.click();
    };
    await page.evaluate(() => {window.noAddress = 'Its Circus Core is too old for this'});
    await copy();
    await at('#toast').getByText('Could not copy the address: Its Circus Core is too old for this').waitFor();
    await page.evaluate(() => {window.noAddress = ''});
    await openMenu();
    await row.locator('.value').getByText('t7',{exact:true}).waitFor();
    await shot('address-in-menu');
    await row.click();
    await at('#toast').getByText('Copied t7').waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()),'t7');

    await field.click();
    await key('Control+v');
    const owner = $('#found > .entry').first();
    await owner.locator('.word').getByText('t7',{exact:true}).waitFor();
    assert.equal(await owner.locator('.name').textContent(),SHORT);
    await $('#found .hits').getByText('The buoy needs paint').waitFor();
    assert.equal(await owner.locator('.name').textContent(),SHORT,'the chats that mention the address stand below');
    assert.equal(await $('#found .row .name').filter({hasText:SHORT}).count(),1);
    await shot('address');
    await key('Enter');
    await at('#chat').getByText('At nine').waitFor();
    // A part of an address and one that no agent has.
    for (const text of ['t','t77']) {
      await field.fill(text);
      await page.waitForTimeout(400);
      assert.equal(await $('#found .word').filter({hasText:/^t/}).count(),0,text);
    }
    await page.close();
  }
  // The user asks an agent again that did not tell its sessions.
  {
    const {page,$,field,openChat} = await openPlayed();
    await openChat(LONG,'long','Question 29');
    await page.evaluate(() => {window.listFails = 'No such command'});
    await field.fill('paint');
    await $('#found').getByText('Pi did not answer.').waitFor();
    await page.evaluate(() => {window.listFails = ''});
    await $('#found [data-again]').click();
    await $('#found [data-stored]').click();
    await page.locator('.shell .chat-tab.current').filter({hasText:'Lighthouse paint'}).waitFor();
    await page.close();
  }

  // Only the open chat. The part that is not loaded counts too.
  {
    const {page,at,key,field,own,shot,count,openChat} = await openPlayed();
    const turns = () => at('#chat .turn').count();
    await openChat(LONG,'long','Question 29');
    await at('#input').click();
    await key('Control+f');
    await at('#chatFind input:focus').waitFor();
    await page.keyboard.type('lighthouse');
    await count('2 of 2');
    assert.deepEqual(await current(at),{text:'lighthouse',turn:'27',isSeen:true});
    assert.equal(await turns(),PART,'the older part waits');
    await measure(at('#chatFind'),['.shut','.find-options','.newer','.older']);
    await shot('chat');
    await key('Enter');
    await count('1 of 2');
    assert.deepEqual(await current(at),{text:'lighthouse',turn:'3',isSeen:true});
    assert.equal(await turns(),TURNS);
    await key('Shift+Enter');
    await count('2 of 2');
    await key('F3');
    await count('1 of 2');
    // Escape closes it and gives the focus back. The last words come again.
    await key('Escape');
    await at('#input:focus').waitFor();
    assert.equal(await at('#chatFind').isVisible(),false);
    assert.equal(await current(at),null);
    await key('Control+f');
    assert.equal(await own.inputValue(),'lighthouse');

    // The text of a message from another agent counts once, and its row does not.
    await own.fill('buoy');
    await count('1 of 1');

    // The steps, and the way to all chats.
    await own.fill('rope locker');
    await at('[data-steps]').click();
    await count('1 of 1');
    assert.equal((await current(at)).isSeen,true,'the closed step opens');
    await own.fill('ferry');
    await count('None');
    await shot('nothing');
    await at('[data-all]').click();
    assert.equal(await field.inputValue(),'ferry');
    await page.close();
  }
  // The host cannot count the older part. What is loaded is still found.
  {
    const {page,at,key,own,count,openChat} = await openPlayed();
    await openChat(LONG,'long','Question 29');
    await page.evaluate(() => {window.refuses = 'The disk is full'});
    await at('#input').click();
    await key('Control+f');
    await own.fill('door');
    // The count is the same before the answer of the host, so only its title tells that the host failed.
    await at('#chatFind .count[title*="The disk is full"]').waitFor();
    await count('1 of 1+');
    await own.fill('keeper');
    await at('#chatFind').getByText('Nothing found in the loaded part.').waitFor();
    await page.close();
  }

  // The samples: the bars, the icons and a narrow window.
  {
    const {page,$,at,key,field,own,shot} = await open();
    await page.goto(pathToFileURL('prototype.html').href+'#review');
    await field.waitFor();
    await page.waitForTimeout(1000);
    // A gradient that is not found leaves the icon in its place and draws nothing.
    const isDrawn = async place => {
      const picture = (await at(place).screenshot()).toString('base64');
      const blue = await page.evaluate(async picture => {
        const image = await createImageBitmap(await (await fetch('data:image/png;base64,'+picture)).blob());
        const canvas = new OffscreenCanvas(image.width,image.height).getContext('2d');
        canvas.drawImage(image,0,0);
        const {data} = canvas.getImageData(0,0,image.width,image.height);
        return data.filter((_,i) => i % 4 === 2 && data[i]-data[i-2] > 40).length;
      },picture);
      assert.ok(blue > 30,place+' is not drawn: '+blue);
    };
    await isDrawn('#findChat');
    await at('#input').click();
    await key('Control+f');
    await own.fill('the');
    await isDrawn('#findChat');
    await isDrawn('#chatFind .find-field>svg');
    const [all,one] = [await $('.finder').boundingBox(),await at('#chatFind').boundingBox()];
    assert.deepEqual([all.y,all.height],[one.y,one.height],'both bars stand on one line');
    await field.fill('the');
    await $('#found mark').first().waitFor();
    await shot('samples');
    await $('.find-options').click();
    await shot('options');
    await key('Escape');
    await $('.find-options:focus').waitFor();
    // Behind a dialog nothing opens.
    await $('.finder .clear').click();
    await at('#chatFind .shut').click();
    await $('[title="New project"]').click();
    await $('dialog #new-name').waitFor();
    await key('Control+f');
    await key('Control+Shift+f');
    assert.equal(await at('#chatFind').isVisible(),false);
    assert.equal(await $('dialog #new-name:focus').count(),1);
    await key('Escape');
    await $('dialog #new-name').waitFor({state:'detached'});
    await field.fill('the');
    await page.setViewportSize({width:620,height:700});
    await page.waitForTimeout(400);
    await key('Control+Shift+f');
    await $('.finder input:focus').waitFor();
    await shot('narrow-all');
    await $('#found .hits [data-hit]').first().click();
    await at('#chat').getByText('just before sunrise').waitFor();
    const place = await current(at);
    assert.deepEqual([place.text,place.isSeen],['the',true]);
    await key('Control+f');
    await at('#chatFind input:focus').waitFor();
    await measure(at('#chatFind'),['.shut','.find-options','.newer','.older']);
    await shot('narrow');
    await page.close();
  }
  await browser.close();
  assert.deepEqual(errors,[]);
  console.log('All chats and the open chat can be searched, also in the parts that are not loaded.');
})().catch(error => {failed = error}).finally(() => {
  if (failed) console.error(failed);
  process.exit(failed ? 1 : 0);
});
