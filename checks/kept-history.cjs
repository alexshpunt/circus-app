// History as the record of the work: the filter of its steps, the step of a search in the history with its links into other
// chats, the step System prompt changed, and Settings → History.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {openNative} = require('./lib/native.cjs');

const SESSION = 'kept',TURNS = 30,PART = 10;
const shoot = (page, name) => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/kept-history-${name}.png`});

// Plays the app and an agent that has a conversation of 30 turns. The user closed another chat of it.
function playAgent({SESSION,TURNS,PART}) {
  const text = text => [{type:'text',text}];
  const paragraphs = Array.from({length:8},(_,n) => `Paragraph ${n}.`).join('\n\n');
  const timeOf = (turn, second) => new Date(2026,0,5,9,turn,second).toISOString();
  const chat = (session, name, gone) => ({agent:'pi',session,name,project:'Shop',gone});
  const found = {count:3,chats:2,notes:[],hits:[
    // The core writes the pipe of an ID like this, because an agent copies the ID into a shell.
    {id:'pi/closed/x%7C1',chat:chat('closed','Payment tests','closed'),from:'step',title:'Ran npm test',quote:'Port 5432 is busy',time:new Date(2025,11,12,9).toISOString(),failed:true},
    {id:'pi/closed/xu',chat:chat('closed','Payment tests','closed'),from:'user',title:null,quote:'Why is the port busy?',time:new Date(2025,11,12,8).toISOString()},
    {id:`pi/${SESSION}/t22`,chat:chat(SESSION,'Kept chat',null),from:'step',title:'Ran docker ps',quote:'port 5432',time:timeOf(22,1),failed:true}
  ]};
  const commands = {
    3:['make old','It failed long ago','failed'],
    22:['docker ps','port 5432 is taken','failed'],
    25:['circus history search "port 5432" --since 30d',JSON.stringify(found),'completed']
  };
  const answers = {29:`I [saw it](#step-pi/${SESSION}/t22) and [an older one](#step-pi/${SESSION}/t3).`};
  const step = (id, [command,output,status]) => ({sessionUpdate:'tool_call_update',toolCallId:id,title:'bash',name:'bash',kind:'execute',status,rawInput:{command},
    rawOutput:{output,exitCode:status === 'failed' ? 1 : 0},content:[{type:'content',content:text(output)[0]}]});
  const turnOf = turn => [
    {sessionUpdate:'user_message',messageId:`u${turn}`,content:text(`Question ${turn}`)},
    step(`t${turn}`,commands[turn] ?? [`echo ${turn}`,`Printed ${turn}`,'completed']),
    {sessionUpdate:'agent_message',messageId:`a${turn}`,content:text(`${answers[turn] ?? `Answer ${turn}`}\n\n${paragraphs}`)}
  ].map((update,second) => ({...update,_meta:{'app.circus/time':timeOf(turn,second)}}));
  const partBefore = end => {
    const start = Math.max(0,end - PART);
    return {updates:Array.from({length:end - start},(_,n) => turnOf(start + n)).flat(),before:start ? `messageId/u${start}` : null};
  };
  const closed = {before:null,updates:[
    {sessionUpdate:'user_message',messageId:'xu',content:text('Why is the port busy?')},step('x|1',['npm test','Port 5432 is busy','failed']),
    {sessionUpdate:'agent_message',messageId:'xa',content:text('A container has it.')}
  ].map((update,second) => ({...update,_meta:{'app.circus/time':new Date(2025,11,12,9,0,second).toISOString()}}))};

  const versions = [{since:timeOf(0,0),changed:[],missing:[]},{since:timeOf(5,0),changed:[{kind:'tools',name:'browser'}],missing:[]},{since:timeOf(27,0),changed:[{kind:'files',name:'AGENTS.md'},{kind:'tools',name:'history'}],missing:[]}];
  const changes = {
    [timeOf(5,0)]:[{kind:'tools',name:'browser',before:'Opens pages',after:null}],
    [timeOf(27,0)]:[{kind:'files',name:'AGENTS.md',before:'The database uses port 1.',after:'The database uses port 5432.'},{kind:'tools',name:'history',before:null,after:'Searches the chats.'}]
  };
  const send = message => fromApp({type:'agents',message});
  const line = (direction, message) => send({op:'line',agent:'pi',session:SESSION,line:{time:new Date().toISOString(),agent:'pi',direction,message}});
  const results = {
    page:({session,before}) => session === 'closed' ? closed : partBefore(before ? Number(before.match(/\d+$/)[0]) : TURNS),
    prompts:({session}) => ({versions:session === SESSION ? versions : []}),
    prompt_changes:({since}) => changes[since],
    search:({search}) => search.failed ? [{agent:'pi',session:SESSION,count:Number(search.sessions[0].before.match(/\d+$/)[0]) > 3 ? 1 : 0,places:0,hits:[]}] : [],
    closed_chats:() => []
  };
  window.changePrompt = () => {
    // After the answer: an agent can tell a new prompt before its next request.
    const since = timeOf(29,5);
    versions.push({since,changed:[{kind:'skills',name:'write-tests'}],missing:['tools']});
    changes[since] = [{kind:'skills',name:'write-tests',before:null,after:'Use it for tests.'}];
    line('host',{jsonrpc:'2.0',method:'_circus/prompt_changed',params:{sessionId:SESSION}});
  };
  window.playApp = message => {
    if (message.op === 'join') send({op:'ready',agents:[{id:'pi',name:'Pi',options:[]}],folders:['~']});
    else if (message.op === 'history') send({op:'history',agent:'pi',session:message.session,lines:[]});
    else if (results[message.op]) send({op:'done',id:message.id,result:results[message.op](message)});
    else if (message.op === 'send') {
      const {id,method,params} = message.message;
      line('to_agent',message.message);
      if (method === 'session/resume') {
        const {updates,before} = partBefore(TURNS);
        for (const update of [...updates,{sessionUpdate:'replay_complete',_meta:{'app.circus/history':{before}}}]) line('from_agent',{method:'session/update',params:{sessionId:params.sessionId,update}});
      }
      line('from_agent',{id,result:method === 'session/new' ? {sessionId:'empty'} : {}});
    }
  };
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH}),errors = [];
  const open = async () => {
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.stack));
    return page;
  };
  const page = await open();
  try {
    await openNative(page,{agents:true});
    await page.evaluate(playAgent,{SESSION,TURNS,PART});
    await page.evaluate(session => {
      const {webview} = chrome,{postMessage} = webview;
      webview.postMessage = message => {
        postMessage(message);
        if (message.type === 'agents') setTimeout(playApp,0,message.message);
      };
      playApp({op:'join'});
      const [frame] = document.querySelectorAll('iframe');
      runner.openStored(frame.contentWindow,{title:'Kept chat',real:{session},state:{harness:'pi',folder:'~'}});
    },SESSION);
    const chat = await frameWith(page,'Question 29');
    const steps = chat.locator('#activity .call'),step = words => steps.filter({hasText:words});

    // A link in an answer opens the step in History, also in a part that is not loaded.
    await chat.locator('#chat a',{hasText:'saw it'}).click();
    await step('docker ps').and(chat.locator('[open]')).waitFor();
    assert.equal(await chat.locator('#chat .turn',{hasText:'Question 3'}).filter({hasText:'Answer 3'}).count(),0);
    const count = chat.locator('.history-bar [role=status]');
    // One step in each turn and the one of the prompt.
    await chat.getByText('11 loaded steps').waitFor();
    await shoot(page,'own-step');

    // The search is a step of its own, with the found steps by chat.
    const searched = step('Searched history');
    assert.match((await searched.locator('summary').first().innerText()).replace(/\s+/g,' '),/port 5432 · since 30d.*3 results in 2 chats/);
    await searched.locator('summary').first().click();
    assert.equal(await searched.locator('.history-hit').count(),3);
    await searched.getByText('2 results · Closed').waitFor();
    await searched.getByText('Dec 12').first().waitFor();
    await shoot(page,'searched');

    // The filter also loads older parts, and tells how many failed steps are before the loaded ones.
    const choose = async name => {
      await chat.locator('.history-bar [data-pick]').click();
      await chat.locator('.pop-row').filter({hasText:name}).click();
    };
    await choose('Context and model');
    const prompt = step('System prompt changed');
    await prompt.first().waitFor();
    // The older change comes with its part.
    await prompt.filter({hasText:'browser'}).waitFor();
    await prompt.filter({hasText:'AGENTS.md, history'}).locator('summary').first().click();
    await prompt.getByText('The database uses port 5432.').waitFor();
    await prompt.getByText('Searches the chats.').waitFor();
    await shoot(page,'prompt');
    await page.evaluate(() => changePrompt());
    const last = prompt.filter({hasText:'write-tests'});
    await last.waitFor();
    await last.locator('summary').first().click();
    await last.getByText('Not known: tools').waitFor();
    // Alone it stands as a row below the answer, not in a group of work without a time.
    await chat.locator('#chat .reply-wrap + .kept-notices',{hasText:'System prompt changed'}).waitFor();
    assert.equal(await chat.locator('#chat .work-heading').getByText('Worked',{exact:true}).count(),0);
    await shoot(page,'prompt-alone');
    await choose('Failed steps');
    await step('make old').waitFor();
    assert.equal(await steps.count(),2);
    assert.equal(await count.innerText(),'2 of 33 steps');
    await shoot(page,'failed');
    await chat.locator('.history-bar [data-show-all]').click();
    await count.getByText('33 steps',{exact:true}).waitFor();

    // The turns that came later stand before the first number.
    await chat.locator('#chat a',{hasText:'an older one'}).click();
    await step('make old').and(chat.locator('[open]')).waitFor();

    // A found step opens its chat, which is closed and in no row.
    await searched.locator('.history-hit',{hasText:'npm test'}).click();
    const other = await frameWith(page,'A container has it.');
    await other.locator('#activity .call[open]').filter({hasText:'npm test'}).waitFor();
    await shoot(page,'closed-chat');

    const sample = await open();
    await sample.goto(pathToFileURL('prototype.html').href+'#projects');
    const window = sample.frameLocator('.window iframe:visible').first();
    await window.locator('#input').waitFor();
    await sample.evaluate(() => {
      const frame = [...document.querySelectorAll('iframe')].find(frame => frame.checkVisibility() && frame.contentWindow.demo?.projects);
      frame.contentWindow.demo.openSettings('history');
    });
    await window.getByText('An agent finds the chats of all projects.').waitFor();
    await shoot(sample,'settings');
    await window.locator('.settings-history [data-pick]').click();
    await window.locator('.pop-row').filter({hasText:'Chats of its project'}).click();
    await window.getByText('An agent also finds the other chats of its project').waitFor();
    assert.equal(await window.locator('.settings-history [data-private]').isVisible(),false);
    await sample.setViewportSize({width:560,height:800});
    await shoot(sample,'settings-narrow');
    assert.deepEqual(errors,[]);
  } catch (error) {
    await shoot(page,'failed-here');
    console.error(errors);
    throw error;
  }
  await browser.close();
  console.log('History filters its steps, shows searches and changes of the prompt, and opens the steps of other chats.');
})().catch(error => {console.error(error);process.exit(1)});

async function frameWith(page, text) {
  for (const end = Date.now() + 8000; Date.now() < end; await page.waitForTimeout(50)) {
    for (const frame of page.frames()) {
      if (await frame.evaluate(text => document.querySelector('#chat')?.textContent.includes(text),text).catch(() => false)) return frame;
    }
  }
  throw new Error(`No chat shows "${text}"`);
}
