// The model menu of a real agent: the facts that the agent tells about its models, a switch to a model that is too small
// for the chat, and the last models of the user.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');

const MODELS = {
  Anthropic:{big:{size:1048576,input:3,output:15,images:true},middle:{size:272000,input:1.25,output:10,images:true}},
  OpenRouter:{tiny:{size:8192,input:.075,output:.3,images:false},unpriced:{size:131072,images:false},unknown:undefined}
};
const COMPLETED = {status:'completed',summary:[{type:'text',text:'Twelve orders.'}]};

// Plays the app with one Pi and one session. window.beginCompaction() and window.endCompaction(end) are the two sides of a
// compaction, and window.refuses is the reason why Pi does not take the command.
function playAgent(MODELS) {
  if (window !== top) return;
  const {webview} = chrome,{postMessage} = webview,session = 'orders';
  const send = message => fromApp({type:'agents',message});
  const text = value => ({type:'text',text:value});
  let current = 'Anthropic/big',compactions = 0;
  const options = () => [{configId:'model',category:'model',type:'select',currentValue:current,options:Object.entries(MODELS).map(([name,models]) => ({
    groupId:name,name,options:Object.entries(models).map(([id,facts]) => ({value:name + '/' + id,name:id,...(facts && {_meta:{'app.circus/model':facts}})}))
  }))}];
  const line = (direction, message) => send({op:'line',agent:'pi',session,line:{time:new Date().toISOString(),agent:'pi',direction,message}});
  const update = update => line('from_agent',{method:'session/update',params:{sessionId:session,update}});
  const updates = [{sessionUpdate:'user_message',messageId:'u1',content:[text('Count the orders')]},{sessionUpdate:'agent_message',messageId:'a1',content:[text('There are twelve.')]}];
  // The messages and the choices of a model. The page also asks for other things at any time, such as the limits.
  window.asked = [];
  window.beginCompaction = () => {
    update({sessionUpdate:'state_update',state:'running'});
    update({sessionUpdate:'compaction_update',compactionId:'k' + ++compactions,status:'in_progress'});
  };
  window.endCompaction = end => {
    update({sessionUpdate:'compaction_update',compactionId:'k' + compactions,...end});
    update({sessionUpdate:'state_update',state:'idle'});
  };
  const answers = {
    'session/new':() => ({sessionId:'fresh',configOptions:options()}),
    'session/resume'() {
      updates.forEach(update);
      update({sessionUpdate:'replay_complete'});
      update({sessionUpdate:'usage_update',used:120000,size:1048576});
      return {configOptions:options()};
    },
    'session/set_config_option'({value}) {
      current = value;
      return {configOptions:options()};
    },
    // Pi answers the command before it compacts.
    'session/prompt'() {
      setTimeout(beginCompaction,100);
      return {messageId:'m' + compactions};
    }
  };
  window.playApp = ({op,id,message}) => {
    if (op === 'join') send({op:'ready',agents:[{id:'pi',name:'Pi',options:options()}],folders:['~'],helpers:[],closed:[]});
    if (op === 'history') send({op,agent:'pi',session,lines:[]});
    if (op === 'page') send({op:'done',id,result:{updates,before:null}});
    if (op !== 'send' || !message.id) return;
    const {method,params} = message;
    if (method === 'session/prompt') asked.push(params.prompt[0].text);
    if (method === 'session/set_config_option') asked.push(params.value);
    line('to_agent',message);
    if (method === 'session/prompt' && window.refuses) line('from_agent',{id:message.id,error:{code:-32603,message:window.refuses}});
    else line('from_agent',{id:message.id,result:answers[method]?.(params) ?? {}});
  };
  webview.postMessage = message => {
    postMessage(message);
    if (message.type === 'agents') setTimeout(playApp,0,message.message);
  };
}

/** Opens the chat of the session. Returns its parts and what a user does in the menu. */
async function openChat(page, models) {
  await openNative(page,{agents:true});
  await page.evaluate(playAgent,models);
  await page.evaluate(() => playApp({op:'join'}));
  await page.evaluate(() => {
    const [frame] = document.querySelectorAll('iframe');
    runner.openStored(frame.contentWindow,{title:'Orders',real:{session:'orders'},state:{harness:'pi',folder:'~'}});
  });
  const app = appOf(page),chip = app.locator('#modelChip'),menu = app.locator('.pop.models.show');
  await app.locator('#chat').getByText('There are twelve.').waitFor();
  await chip.filter({hasText:'big'}).waitFor();
  const row = name => menu.locator('.pop-list .pop-row').filter({has:app.locator('.name').getByText(name,{exact:true})});
  return {
    app,chip,menu,row,
    foot:menu.locator('.foot'),
    async openGroup(name) {
      await chip.click();
      await menu.locator('.tabs').getByText(name,{exact:true}).click();
    },
    // What reached the agent since the last look.
    asked:() => page.evaluate(() => asked.splice(0)),
    end:end => page.evaluate(end => endCompaction(end),end)
  };
}

async function checkFacts(page, shot) {
  const {chip,menu,row,foot,openGroup} = await openChat(page,MODELS);
  await openGroup('Anthropic');
  assert.match(await row('big').innerText(),/big\s+1M/);
  await row('big').hover();
  assert.equal(await foot.innerText(),'Text and images · $3 in, $15 out per 1M');
  await row('middle').hover();
  assert.match(await row('middle').innerText(),/272k/);
  assert.equal(await foot.innerText(),'Text and images · $1.25 in, $10 out per 1M');
  await shot('facts');
  await menu.locator('.tabs').getByText('OpenRouter',{exact:true}).click();
  await row('tiny').hover();
  assert.equal(await foot.innerText(),'Too small for this chat (120k)');
  // A fact that Pi does not know is absent.
  await row('unpriced').hover();
  assert.equal(await foot.innerText(),'Text only');
  await row('unknown').hover();
  assert.equal(await foot.innerText(),'');
  assert.equal(await row('unknown').locator('.size').count(),0);
  await page.keyboard.press('Escape');
  await menu.waitFor({state:'hidden'});
  assert.equal(await chip.innerText(),'big');
}

async function checkSwitch(page, shot) {
  const {app,chip,menu,row,openGroup,asked,end} = await openChat(page,MODELS);
  const compactAndSwitch = async () => {
    await openGroup('OpenRouter');
    await row('tiny').click();
    await menu.getByText('This chat has 120k tokens, and the model takes 8k.').waitFor();
    await shot('question');
    await menu.getByRole('button',{name:'Compact and switch'}).click();
  };
  const compacting = app.locator('.compact-run:visible');
  await asked();

  // The user goes back: nothing happens.
  await openGroup('OpenRouter');
  await row('tiny').click();
  await menu.getByRole('button',{name:'Cancel'}).click();
  await page.keyboard.press('Escape');
  await menu.waitFor({state:'hidden'});
  assert.deepEqual(await asked(),[]);

  for (const [outcome,sign] of [[{status:'failed',error:{code:-32603,message:'The summary is empty'}},'Compaction failed: The summary is empty'],[{status:'cancelled'},'Compaction cancelled']]) {
    await compactAndSwitch();
    await compacting.waitFor();
    await end(outcome);
    await app.locator('#chat').getByText(sign).waitFor();
    // A switch would come with the same drawing.
    await page.waitForTimeout(300);
    assert.deepEqual(await asked(),['/compact'],'the model changed after: ' + sign);
    assert.equal(await chip.innerText(),'big');
  }

  // The agent does not take the command. A later compaction is not the one that the switch waited for.
  await page.evaluate(() => {window.refuses = 'Pi compacts only an idle session'});
  await compactAndSwitch();
  await app.locator('#toast').getByText('Pi compacts only an idle session').waitFor();
  await page.evaluate(() => {window.refuses = undefined;beginCompaction()});
  await compacting.waitFor();
  await end(COMPLETED);
  await app.locator('#chat').getByText('Context compacted').waitFor();
  await page.waitForTimeout(300);
  assert.deepEqual(await asked(),['/compact'],'the switch took the compaction of another command');
  assert.equal(await chip.innerText(),'big');

  await compactAndSwitch();
  await compacting.waitFor();
  assert.deepEqual(await asked(),['/compact'],'the switch did not wait for the end of the compaction');
  assert.equal(await chip.innerText(),'big');
  await end(COMPLETED);
  await chip.filter({hasText:'tiny'}).waitFor();
  await page.waitForFunction(() => asked.length);
  assert.deepEqual(await asked(),['OpenRouter/tiny']);
}

async function checkNamesOnly(page, shot) {
  const names = Object.fromEntries(Object.entries(MODELS).map(([name,models]) => [name,Object.fromEntries(Object.keys(models).map(id => [id,undefined]))]));
  const {chip,menu,row,foot,openGroup} = await openChat(page,names);
  await openGroup('OpenRouter');
  assert.equal(await foot.isVisible(),false,'a menu without facts has an empty place for them');
  assert.equal(await menu.locator('.size').count(),0);
  await shot('names');
  await row('tiny').click();
  await chip.filter({hasText:'tiny'}).waitFor();
}

// Two windows of one app. Both are open before the first choice.
async function checkRecent(page, shot) {
  const own = {A:{one:undefined,two:undefined,three:undefined},Anthropic:{big:undefined}},without = {A:{one:undefined,three:undefined},Anthropic:{big:undefined}};
  const other = await page.context().newPage();
  other.setDefaultTimeout(8000);
  const first = await openChat(page,own),second = await openChat(other,own);
  const choose = async (chat, name) => {
    await chat.openGroup('A');
    await chat.row(name).click();
    await chat.chip.filter({hasText:name}).waitFor();
  };
  const listed = async ({chip,menu}) => {
    await chip.click();
    assert.equal(await menu.locator('.tabs .chosen').innerText(),'Recent');
    return menu.locator('.pop-list .name').allInnerTexts();
  };
  await choose(first,'one');
  await choose(first,'two');
  await choose(first,'three');
  // The model of the chat is the first, then the choices of the user in the other window.
  assert.deepEqual(await listed(second),['big','three','two','one']);
  await other.keyboard.press('Escape');
  await choose(second,'one');
  assert.deepEqual(await listed(first),['three','one','two']);
  await shot('recent');
  // The agent has one model less after a new start.
  const third = await openChat(other,without);
  assert.deepEqual(await listed(third),['big','one','three']);
  await other.close();
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH}),errors = [];
  try {
    for (const check of [checkFacts,checkSwitch,checkNamesOnly,checkRecent]) {
      const context = await browser.newContext({viewport:{width:1280,height:850}}),page = await context.newPage();
      page.setDefaultTimeout(8000);
      page.on('pageerror',error => errors.push(error.message));
      await check(page,async name => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/model-${name}.png`}));
      await context.close();
    }
    assert.deepEqual(errors,[]);
    console.log('The model menu shows what the agent tells, and a model that is too small waits for the compaction. All windows have the same last models.');
  } finally {await browser.close();}
})().catch(error => {console.error(error);process.exit(1)});
