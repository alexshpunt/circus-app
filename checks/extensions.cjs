// Extensions in a chat: a view with data of the session, a text that is not sent, errors and the switch in Settings.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {openWithExtensions} = require('./lib/extension-agent.cjs');
const {reloadNative} = require('./lib/native.cjs');

const EXTENSIONS = {
  sample:{title:'Sample',files:{
    'index.js':`import {openOf} from './open.js';
      export default function (circus) {
        const view = circus.addView('end-of-chat',draw);
        circus.on('entries',view.update);
        function draw(box) {
          for (const {id} of openOf(circus.chat.entries('sample:open'),circus.chat.entries('sample:done'))) {
            const form = document.createElement('form');
            form.innerHTML = '<label>'+id+' <input name="'+id+'"></label><label><input type="checkbox" name="'+id+'-more" value="yes">More</label><button>Send '+id+'</button>';
            form.onsubmit = event => {
              event.preventDefault();
              circus.chat.send('sample:answer',{id,text:form.querySelector('input').value});
            };
            box.append(form);
          }
        }
      }`,
    'open.js':`export const openOf = (open, done) => open.filter(({id}) => !done.some(item => item.id === id));`
  }},
  broken:{title:'Broken',files:{'index.js':`export default circus => circus.addView('nowhere',() => {})`}},
  clumsy:{title:'Clumsy',files:{'index.js':`export default circus => circus.addView('end-of-chat',box => {
    const button = Object.assign(document.createElement('button'),{textContent:'Break',onclick() {throw new Error('Pressed')}});
    box.append(button);
  })`}}
};

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1280,height:850}});
  page.setDefaultTimeout(8000);
  const app = await openWithExtensions(page,{
    extensions:Object.fromEntries(Object.entries(EXTENSIONS).map(([name,{title}]) => [name,title])),
    entries:[['sample:open',{id:'first'}],['sample:open',{id:'second'}]],
    readFile:(name, path) => EXTENSIONS[name].files[path]
  });
  const first = app.locator('[name=first]'),second = app.locator('[name=second]'),errors = app.locator('.extension-error');
  await second.waitFor();

  // One that fails says its name. The others work.
  assert.match(await errors.innerText(),/Broken does not work in this chat[^]*There is no place "nowhere"/);
  await app.getByRole('button',{name:'Break'}).click();
  await errors.filter({hasText:'Clumsy'}).filter({hasText:'Pressed'}).waitFor();
  assert.equal(await app.getByRole('button',{name:'Break'}).count(),0,'a view of an extension that failed stays');

  // The rest of the view stays as the user left it when an answer goes away.
  await first.fill('One text');
  await app.getByRole('button',{name:'Send first'}).click();
  await page.waitForFunction(() => sent.length);
  assert.deepEqual(await page.evaluate(() => sent),[{sessionId:'One',name:'sample',type:'sample:answer',data:{id:'first',text:'One text'}}]);
  await second.fill('Not sent');
  await app.locator('[name=second-more]').check();
  await second.focus();
  await page.evaluate(() => store('sample:done',{id:'first'}));
  await first.waitFor({state:'detached'});
  assert.equal(await second.inputValue(),'Not sent');
  assert.ok(await second.evaluate(field => field === document.activeElement),'the focus left the field');

  // It is there after a start of the window too.
  await reloadNative(page);
  await second.waitFor();
  assert.equal(await second.inputValue(),'Not sent');
  assert.ok(await app.locator('[name=second-more]').isChecked());
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/extensions.png'});

  // Off: the view goes and the text moves to the message. On: the open question is back.
  await app.locator('#input').fill('Draft');
  const openSettings = () => errors.first().getByRole('button',{name:'Settings'}).click();
  const toggle = app.locator('[data-extension=sample]');
  await openSettings();
  await toggle.uncheck();
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/extensions-settings.png'});
  await second.waitFor({state:'detached'});
  assert.equal(await app.locator('#input').inputValue(),'Draft\n\nNot sent');
  await toggle.check();
  await second.waitFor({state:'attached'});
  assert.equal(await second.inputValue(),'');
  await browser.close();
  console.log('Extensions show their views, keep what the user typed, fail alone and go away with their switch.');
})().catch(error => {console.error(error);process.exit(1)});
