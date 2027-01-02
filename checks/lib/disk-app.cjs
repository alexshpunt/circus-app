// Plays the app, an agent and the disks of its machines, so a check can show a real chat with real files. The states of
// the program use the same host, see src/states.
const {openNative,reload} = require('./native.cjs');
const createDisk = require('../../src/states/disk.js');
const playApp = require('../../src/states/host.js');

/**
 * `disks` has the disk of each machine by its name: {answer({action, path, folder, …})}, also with a promise. This computer has
 * an empty name. `extensions` has the script of each
 * extension by its name. `slowness` is how long a disk thinks, in ms. `talks` has the messages of a session by its ID: [{from_user, text, time}]. The page gets them as
 * window.talks, say(session, text, machine) lets the agent write, tell(session, update, machine) sends another update, and
 * while window.fails has a text, no message arrives. window.outputs has the output of each terminal by its ID,
 * print(terminal, text) adds to it, window.keys has what the user typed as [terminal, text], breakTerminals(isBroken) cuts
 * the connection of the terminals or gives it back, window.stopped has the terminals that the user stopped, and while
 * window.stopFails has a text, no terminal stops. window.started has the terminals that the user started: [{chat, folder, machine}].
 * While window.startFails has a text, none starts. While window.endFails has one, none ends. playApp({op:'leave_shell',terminal,code}) ends the program of one.
 * addEntry(session, type, data) stores data of an extension, as an agent or another window does. While window.entryFails has a
 * text, the page cannot store any. runCommand(argv) of the check answers for circus.
 * `pages` has the updates that the host stored for a session by its ID, such as for that of a subagent.
 * `part` is how many messages of a talk come at once: the chat asks for the older ones.
 * `agent` is the agent of all chats. While window.needsLogin is true, it takes no message, see window.logins and endLogin().
 * While window.startFails has a text, the agent does not start and says it.
 * It plays again after a reload. `session` is the chat that the window itself starts with, so the
 * page loads once more, now with the agent. `start` has more fields of the first message from the app.
 */
async function openWithDisks(page,{disks,slowness = 0,reply,extensions = {},talks = {},part,pages = {},session,start,agent = {id:'pi',name:'Pi',options:[]}}) {
  await page.route('https://runner.invalid/extensions/**',route =>
    route.fulfill({body:extensions[new URL(route.request().url()).pathname.split('/')[2]],contentType:'text/javascript'}));
  const played = {reply,talks,part,pages,agent,extensions:Object.keys(extensions).map(name => ({name,title:name,scripts:[`/extensions/${name}/v1/index.js`]}))};
  await page.exposeFunction('answerDisk',async (machine,request) => {
    if (slowness) await new Promise(resolve => setTimeout(resolve,slowness));
    try {
      return {result:await disks[machine].answer(request)};
    } catch (error) {
      return {error:error.message};
    }
  });
  await openNative(page,{agents:true,pages:true,session,...start});
  await page.evaluate(playApp,played);
  await page.evaluate(() => playApp({op:'join'}));
  await page.addInitScript(playApp,played);
  if (session) await reload(page);
}
const openChat = (page,{title,session,folder,machine,agent = 'pi'}) => page.evaluate(({title,session,folder,machine,agent}) =>
  runner.openStored(document.querySelector('iframe').contentWindow,{title,real:{session},state:{harness:agent,folder,...(machine && {machine})}}),
{title,session,folder,machine,agent});

module.exports = {createDisk,openWithDisks,openChat};
