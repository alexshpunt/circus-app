// A new chat starts with the choices of the last launch: of its project, or of any chat at the top level.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {projectRow} = require('./lib/projects.cjs');
const {openNative} = require('./lib/native.cjs');

function driver(page) {
  const app = appOf(page),at = selector => app.locator(selector),tree = at('#projects');
  const start = async () => ({
    machine:await at('#machine').innerText(),folder:await at('#folder .path').innerText(),
    agent:await at('#agent').innerText(),model:await at('#modelChip').innerText(),level:await at('#levelChip').innerText()
  });
  return {
    at,tree,start,
    async newChat(project) {
      if (project) await projectRow(tree,project).hover();
      await tree.getByTitle(project ? 'New chat in '+project : 'New chat',{exact:true}).click();
      await at('body.home').waitFor();
      return start();
    },
    async pick(button,name) {
      await at(button).click();
      await at('.pop.show').getByText(name,{exact:true}).click();
    },
    async launch(text) {
      await at('#input').fill(text);
      await at('#input').press('Enter');
      await tree.getByTitle(new RegExp('^Open '+text)).waitFor();
      await at('body:not(.home)').waitFor();
      await at('#chat').getByText(/simulated session/).waitFor();
    }
  };
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const context = await browser.newContext({viewport:{width:1280,height:850}});
  const errors = [];
  async function open() {
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.message));
    return page;
  }
  try {
    const page = await open();
    await page.goto(pathToFileURL('prototype.html').href+'#projects');
    const {at,tree,start,newChat,pick,launch} = driver(page);
    await tree.waitFor();

    await newChat('Development');
    await pick('#machine','laptop · Windows');
    await pick('#agent','Codex');
    await pick('#folder','C:\\Users\\demo\\Documents');
    await at('#levelChip').click();
    await page.keyboard.press('Home');
    await page.keyboard.press('Enter');
    const inDevelopment = await start();
    assert.equal(inDevelopment.agent,'Codex');
    await launch('First in Development');

    assert.deepEqual(await newChat('Development'),inDevelopment,'the project forgot its last launch');
    assert.deepEqual(await newChat(),inDevelopment,'the top level does not follow the last launch');
    // A project without launches takes all but the folder, which belongs to another project.
    const {folder,...others} = await newChat('Marketing');
    assert.equal(folder,'Automatic');
    assert.deepEqual({...others,folder:inDevelopment.folder},inDevelopment);

    await pick('#machine','laptop · WSL');
    await pick('#agent','Claude Code');
    const inMarketing = await start();
    await launch('First in Marketing');
    assert.deepEqual(await newChat('Development'),inDevelopment,'another project changed the choices of this one');
    // This empty chat was open before the launch.
    assert.deepEqual(await newChat(),inMarketing,'an untouched empty chat does not follow the last launch');

    await pick('#agent','Antigravity');
    const chosen = await start();
    await newChat('Development');
    await launch('Second in Development');
    assert.deepEqual(await newChat(),chosen,'a launch changed what the user chose in an empty chat');
    await page.close();

    // Real agents: the choices outlive the app, and a window opens with them.
    const last = {machine:'laptop-wsl',folder:'/srv/work',harness:'codex',model:'gpt-6-sol',level:'low',from:'last'};
    const app = await open();
    await app.addInitScript(last => {
      if (window === top) localStorage.setItem('circus.last-launch',JSON.stringify(last));
    },last);
    await openNative(app,{id:20,agents:true});
    const native = driver(app);
    await native.at('body.home').waitFor();
    const opened = await native.start();
    assert.deepEqual([opened.folder,opened.agent,opened.model,opened.level],['/srv/work','Codex','gpt-6-sol','low']);

    assert.deepEqual(errors,[]);
    console.log('New chats start with the last launch of their project or of any chat.');
  } finally {await browser.close();}
})().catch(error => {console.error(error);process.exit(1)});
