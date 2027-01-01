// Plays the scenarios of a check with real agents. Much of their time is a wait for the programs, so some can play at the same time.
const assert = require('node:assert/strict');
const {startApp} = require('./real-app.cjs');

/** What the open chat shows, to tell a race from a fault: its end, the messages that wait and the field. */
const looksOf = circus => circus.app.locator('body').evaluate(() => Object.fromEntries(['#chat','#queued','#input'].map(name => {
  const element = document.querySelector(name);
  return [name,(element?.value ?? element?.innerText)?.slice(-500)];
})),undefined,{timeout:2000}).catch(error => error.message);

/** Why the field is hidden, and which chats the window has: a field that stays hidden has no other trace. */
const fieldOf = async circus => {
  const chats = await circus.page.evaluate(() => ({
    window:document.body.className,
    chats:[...document.querySelectorAll('iframe')].map(frame => ({shown:!frame.hidden && getComputedStyle(frame).visibility,title:frame.contentWindow.document.getElementById('paneTitle')?.textContent,body:frame.contentDocument.body.className})),
    agents:runner.agents?.on().agents().map(({id}) => id),
    found:runner.agents && {search:runner.agentSetup?.search(),agents:runner.agentSetup?.list().map(({id,step,program}) => ({id,step,program}))}
  }));
  const hidden = await circus.app.locator('#input').evaluate(input => {
    const found = [];
    for (let element = input;element;element = element.parentElement) {
      const {display,visibility} = getComputedStyle(element);
      if (display === 'none' || visibility !== 'visible') found.push(`${element.tagName}#${element.id}.${element.className}: ${display} ${visibility}`);
    }
    return found;
  },undefined,{timeout:2000}).catch(error => error.message);
  return JSON.stringify({hidden,...chats});
};

/**
 * scenarios: {name: play(circus)}. Each one gets a Circus of its own from startApp(), so they do not meet. All play, also after
 * a failure, and then the check fails. The first argument of the check plays only the scenarios with these words.
 * name: of the check, for the pictures of failures. isError(message): the messages of the console that are a failure.
 * atOnce: how many play at the same time. Each one has a core, an agent and a page, and a busy machine shows races of the scenarios.
 */
module.exports = async function playScenarios(browser,scenarios,{name:check,isError = () => false,atOnce = 1}) {
  const [only] = process.argv.slice(2),failed = [];
  const queue = Object.entries(scenarios).filter(([name]) => !only || name.includes(only));
  async function playOne(name,play) {
    const errors = [],warnings = [],start = Date.now();
    let circus;
    try {
      circus = await startApp(browser);
      circus.page.on('pageerror',error => errors.push(error.stack));
      circus.page.on('console',message => {
        if (isError(message)) errors.push(message.text());
        else if (['warning','error'].includes(message.type())) warnings.push(message.text().slice(0,300));
      });
      await play(circus);
      assert.deepEqual(errors,[]);
      console.log(`${name}: ${((Date.now() - start) / 1000).toFixed(1)}s`);
    } catch (error) {
      failed.push(name);
      console.error(`Failed: ${name}\n${errors.join('\n')}\nThe model got: ${JSON.stringify(circus?.model.asked)?.slice(0,2000)}\nThe chat shows: ${circus && JSON.stringify(await looksOf(circus))}\nThe field: ${circus && await fieldOf(circus).catch(error => error.message)}\n${error.stack}\nWarnings of the page: ${JSON.stringify(warnings.slice(-20))}\n${await circus?.diagnosis()}`);
      if (process.env.SHOTS) await circus?.page.screenshot({path:`${process.env.SHOTS}/${check}-${name.replaceAll(' ','-')}.png`}).catch(() => {});
    } finally {
      await circus?.close();
    }
  }
  await Promise.all(Array.from({length:atOnce},async () => {
    while (queue.length) await playOne(...queue.shift());
  }));
  assert.deepEqual(failed,[],'Some scenarios failed');
};
