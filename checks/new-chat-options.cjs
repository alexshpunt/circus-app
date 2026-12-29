// A new chat starts its agent with the model and the level that it shows, and shows the real ones if the agent keeps others.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');

const NAMES = {pi:'Pi',claude:'Claude Code',codex:'Codex'};
// What the earlier sessions had last, and what the agent itself starts with.
const USUAL = {model:'large',level:'high'},OWN = {model:'small',level:'low'};

// Plays the app with these agents. window.sessions: the present options of each session.
function playAgents({names,own}) {
  if (window !== top) return;
  const {webview} = chrome,{postMessage} = webview;
  const send = message => fromApp({type:'agents',message});
  const LEVELS = {small:['low','medium'],large:['low','medium','high'],huge:['medium','high','max']};
  const select = (id, category, currentValue, values) => ({id,configId:id,category,type:'select',currentValue,options:values.map(value => ({value,name:value}))});
  const optionsOf = ({model,level}) => [select('model','model',model,Object.keys(LEVELS)),select('effort','thought_level',level,LEVELS[model])];
  window.sessions = {};
  window.prompted = {};
  // known: the options from the past of the journal, as far as the app has read it.
  window.tell = (known, reading) => send({op:'ready',folders:['~'],helpers:[],closed:[],...(reading && {reading}),
    agents:Object.entries(names).map(([id,name]) => ({id,name,options:known ? optionsOf(known) : []}))});
  function playApp({op,id,agent,message}) {
    if (op === 'page') send({op:'done',id,result:{updates:[],before:null}});
    if (op !== 'send' || !message.id) return;
    const {method,params} = message,session = params.sessionId ?? `${agent}-${Object.keys(sessions).length}`;
    const line = (direction, message) => send({op:'line',agent,session,line:{time:new Date().toISOString(),agent,direction,message}});
    line('to_agent',message);
    if (method === 'session/new') sessions[session] = {...own};
    const now = sessions[session];
    if (method === 'session/set_config_option' && !window.refuses) {
      if (params.configId === 'effort') now.level = params.value;
      else Object.assign(now,{model:params.value,level:LEVELS[params.value].includes(now.level) ? now.level : LEVELS[params.value][0]});
    }
    if (method === 'session/prompt') prompted[session] = {...now};
    line('from_agent',{id:message.id,result:{sessionId:session,configOptions:optionsOf(now)}});
  }
  webview.postMessage = message => {
    postMessage(message);
    if (message.type === 'agents') setTimeout(playApp,0,message.message);
  };
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH}),errors = [];
  // A fresh app has no last launch and no stored window.
  async function openFresh() {
    const context = await browser.newContext({viewport:{width:1100,height:750}}),page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.message));
    await openNative(page,{agents:true});
    const at = selector => appOf(page).locator(selector),play = () => page.evaluate(playAgents,{names:NAMES,own:OWN});
    await play();
    const shows = async ({model,level}, what) => {
      await at('#modelChip').getByText(model,{exact:true}).waitFor().catch(async () => assert.equal(await at('#modelChip').innerText(),model,what));
      await at('#levelChip').getByText(level,{exact:true}).waitFor().catch(() => {});
      assert.deepEqual([await at('#modelChip').innerText(),await at('#levelChip').innerText()],[model,level],what);
    };
    return {
      page,at,shows,play,close:() => context.close(),
      tell:(known, reading) => page.evaluate(([known,reading]) => tell(known,reading),[known,reading]),
      async pick(chip, name) {
        await at(chip).click();
        await at('.pop.show').getByText(name,{exact:true}).first().click();
      },
      async pickLevel(key) {
        await at('#levelChip').click();
        await page.keyboard.press(key);
        await page.keyboard.press('Enter');
      },
      /** Sends the first message and returns the options with which the agent got it. */
      async launch() {
        await at('#input').fill('Hello');
        await at('#input').press('Enter');
        await page.waitForFunction(() => Object.keys(prompted).length);
        return page.evaluate(() => Object.values(prompted)[0]);
      }
    };
  }
  try {
    {
      // The app is still reading the past, and the page loads again. So the window was stored without a model.
      const chat = await openFresh();
      await chat.tell(undefined,true);
      await chat.at('body.home').waitFor();
      await chat.page.waitForTimeout(300);
      await reloadNative(chat.page);
      await chat.play();
      await chat.tell(USUAL);
      await chat.shows(USUAL,'a fresh app does not show the options of the last session');
      assert.deepEqual(await chat.launch(),USUAL,'the agent of a fresh app started with other options than the chat showed');
      await chat.shows(USUAL);
      await chat.close();
    }
    {
      // The chat opened in the middle of the past, which ends with other options.
      const chat = await openFresh();
      await chat.tell({model:'huge',level:'max'},true);
      await chat.shows({model:'huge',level:'max'});
      await chat.tell(USUAL);
      await chat.shows(USUAL,'the chat shows options from the middle of the past');
      assert.deepEqual(await chat.launch(),USUAL);
      await chat.close();
    }
    for (const name of Object.values(NAMES)) {
      const chat = await openFresh();
      await chat.tell(USUAL);
      await chat.shows(USUAL);
      if (name !== 'Pi') await chat.pick('#agent',name);
      await chat.pick('#modelChip','huge');
      await chat.pickLevel('Home');
      const chosen = {model:await chat.at('#modelChip').innerText(),level:await chat.at('#levelChip').innerText()};
      assert.equal(chosen.model,'huge');
      assert.notEqual(chosen.level,USUAL.level,'the check did not change the level');
      const got = await chat.launch();
      // This model has no level low, so the agent takes one of its own.
      assert.equal(got.model,'huge',`${name} started with another model`);
      if (chosen.level !== 'low') assert.deepEqual(got,chosen,`${name} started with another level`);
      await chat.shows(got,`the chat hides the real options of ${name}`);
      await chat.close();
    }
    {
      // Enter comes before the options of the agent.
      const chat = await openFresh();
      await chat.tell(undefined,true);
      await chat.at('body.home').waitFor();
      await chat.shows(await chat.launch(),'the chat does not show the options that its session told');
      await chat.close();
    }
    {
      const chat = await openFresh();
      await chat.tell(USUAL);
      await chat.shows(USUAL);
      await chat.page.evaluate(() => {window.refuses = true});
      assert.deepEqual(await chat.launch(),OWN);
      await chat.shows(OWN,'the chat hides that the agent kept its own options');
      await chat.close();
    }
    assert.deepEqual(errors,[]);
    console.log('A new chat starts its agent with the model and the level that it shows, and shows the real ones.');
  } finally {await browser.close();}
})().catch(error => {console.error(error);process.exit(1)});
