// The plus menu shows the skills and prompts of the agent in the chat, and a chosen one goes to it by its name.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {openNative} = require('./lib/native.cjs');

// Plays the app and an agent. It told some commands in a chat before, and a new chat brings one more.
function playAgent() {
  const command = (name, source, description = `Use when you need ${name}.`) => ({type:'command',name,description,_meta:{'app.circus/source':source}});
  const known = [command('plan','extension'),command('commit','prompt'),command('skill:fix-bug','skill'),command('skill:write-tests','skill','Use when you write, change or update tests. '.repeat(12))];
  const send = message => fromApp({type:'agents',message});
  const line = (direction, message) => send({op:'line',agent:'pi',session:'new',line:{time:new Date().toISOString(),agent:'pi',direction,message}});
  const update = update => line('from_agent',{method:'session/update',params:{sessionId:'new',update}});
  window.prompts = [];
  window.playApp = message => {
    if (message.op === 'join') send({op:'ready',agents:[{id:'pi',name:'Pi',options:[],commands:known}],folders:['~']});
    if (message.op === 'history') send({op:'history',agent:'pi',session:'new',lines:[]});
    if (message.op !== 'send') return;
    const {id,method,params} = message.message;
    line('to_agent',message.message);
    if (method === 'session/prompt') takePrompt(params.prompt);
    line('from_agent',{id,result:method === 'session/new' ? {sessionId:'new',availableCommands:[...known,command('skill:self-review','skill')]} : {}});
  };
  // Pi gives the message back with the text of the skill.
  function takePrompt(prompt) {
    prompts.push(prompt);
    const [,name,words] = prompt[0].text.match(/^\/skill:(\S+) (.*)/);
    update({sessionUpdate:'user_message',messageId:'u'+prompts.length,content:[{type:'text',text:`<skill name="${name}" location="/skills/${name}/SKILL.md">\n# Steps\n</skill>\n\n${words}`}]});
    update({sessionUpdate:'state_update',state:'idle',stopReason:'end_turn'});
  }
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1280,height:850}});
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror',error => errors.push(error.message));
  await openNative(page,{agents:true});
  await page.evaluate(playAgent);
  await page.evaluate(() => {
    const {webview} = chrome,{postMessage} = webview;
    webview.postMessage = message => {
      postMessage(message);
      if (message.type === 'agents') setTimeout(playApp,0,message.message);
    };
    playApp({op:'join'});
  });
  const chat = page.frameLocator('iframe:visible'),rows = chat.locator('.pop .pop-row'),names = chat.locator('.pop .pop-row .name');
  const shoot = name => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/commands-${name}.png`});
  const open = async group => {
    await chat.locator('#attach').click();
    await rows.filter({hasText:group}).click();
  };

  await chat.locator('#attach').click();
  await rows.filter({hasText:'Skill'}).waitFor();
  assert.deepEqual(await names.allInnerTexts(),['File','Skill','Prompt']);
  await shoot('menu');
  await rows.filter({hasText:'Prompt'}).click();
  assert.deepEqual(await names.allInnerTexts(),['commit']);
  await rows.first().click();
  const chip = chat.locator('#shelf .resource');
  assert.match(await chip.innerText(),/commit\s*Prompt/);

  // An agent takes one command with a message, so the next choice replaces this one.
  await open('Skill');
  assert.deepEqual(await names.allInnerTexts(),['fix-bug','write-tests']);
  const heights = await rows.evaluateAll(rows => rows.map(row => row.getBoundingClientRect().height));
  assert.ok(heights[1] < 70,`a long description makes a row of ${heights[1]} px`);
  await shoot('skills');
  await rows.filter({hasText:'fix-bug'}).click();
  assert.match(await chip.innerText(),/fix-bug\s*Skill/);
  await chat.locator('#input').fill('The menu jumps');
  await shoot('chip');
  await chat.locator('#input').press('Enter');

  await chat.locator('#chat .bubble').filter({hasText:'The menu jumps'}).waitFor();
  await page.waitForFunction(() => prompts.length);
  assert.deepEqual(await page.evaluate(() => prompts),[[{type:'text',text:'/skill:fix-bug The menu jumps'}]]);
  await page.waitForTimeout(300);
  assert.deepEqual(await chat.locator('#chat .bubble').allInnerTexts(),['/skill:fix-bug The menu jumps']);
  await shoot('sent');

  // The session told its own list.
  await open('Skill');
  assert.deepEqual(await names.allInnerTexts(),['fix-bug','write-tests','self-review']);
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The plus menu has the skills and prompts of the agent, and a chosen one goes with the message.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
