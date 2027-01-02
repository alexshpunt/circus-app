// The real web pages of the Windows app: where the app tells it to paint them, and what leads to them.
// The pages themselves are the work of windows/WebPages.cs. Here the check answers in its place.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');
const {openView} = require('./lib/panel.cjs');
const DOT = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1600,height:900}}),errors = [];
  page.on('pageerror',error => errors.push(error.message));
  await openNative(page,{pages:true});
  const app = appOf(page),at = selector => app.locator(selector),shown = selector => at('.browser:visible '+selector);
  const sent = (op,id) => page.evaluate(([op,id]) => messages.filter(message => message.type === 'page' && message.op === op && (!id || message.id === id)),[op,id]);
  const answer = (id,event,data) => page.evaluate(message => fromApp(message),{type:'page',id,event,...data});
  const loaded = (id,url,title) => answer(id,'state',{url,title,loading:false,back:false,forward:false});
  const pictureAfter = count => page.waitForFunction(count => messages.filter(message => message.type === 'page' && message.op === 'picture').length > count,count);
  // The last place of a page, as soon as it is the wanted one.
  async function placed(id,wanted) {
    let last;
    for (let tries = 0; tries < 60; tries++) {
      last = (await sent('place',id)).at(-1);
      if (last && wanted(last)) return last;
      await page.waitForTimeout(50);
    }
    assert.fail('The page has another place: '+JSON.stringify(last));
  }
  await at('#projects').getByTitle(/^Open Backend( · |$)/).click();
  await at('#chat .bubble').first().waitFor();

  // A new browser has its page over the whole area under the bar.
  await openView(app,'Browser');
  await page.keyboard.type('example.com');
  await page.keyboard.press('Enter');
  assert.deepEqual((await sent('go')).map(({id,url}) => [id,url]),[[1,'https://example.com/']]);
  await loaded(1,'https://example.com/','Example Domain');
  await at('#paneTabs [aria-selected=true]').filter({hasText:'Example Domain'}).waitFor();
  const stage = await shown('.site-stage').boundingBox();
  const {box} = await placed(1,({box,covers}) => box && !covers.length);
  for (const side of ['x','y','width','height']) assert.ok(Math.abs(box[side] - stage[side]) <= 1,side);

  // The page follows the edge of the panel.
  const edge = await at('#divider').boundingBox();
  assert.ok(stage.x - edge.x - edge.width >= 5,'The page leaves room for the line of the panel');
  await page.mouse.move(edge.x + edge.width / 2,300);
  await page.mouse.down();
  await page.mouse.move(edge.x - 200,300,{steps:5});
  await page.mouse.up();
  await placed(1,place => place.box.width > box.width + 150);

  // A menu shows through a hole of its own shape.
  await at('#input').click();
  await page.keyboard.press('Control+Shift+P');
  const {covers:[hole]} = await placed(1,({covers}) => covers?.length === 1);
  const menu = await at('.commands').boundingBox();
  assert.ok(Math.abs(hole.x - menu.x) <= 1 && Math.abs(hole.width - menu.width) <= 1 && hole.radius > 0);
  await page.keyboard.press('Escape');
  await placed(1,({covers}) => covers?.length === 0);
  await page.waitForTimeout(400);

  // The search of the side panel lies over the page, and its bar moves the page down. This page gives no answer.
  const list = at('.panel-search'),bar = at('.panel-find'),before = (await placed(1,({box}) => box)).box;
  await at('#findPanel').click();
  // A tooltip would lie over the page too.
  await page.mouse.move(300,300);
  await page.keyboard.type('lamp');
  await placed(1,({box,covers}) => !box || covers?.some(({x,y,width,height}) => x <= box.x && y <= box.y &&
    x + width >= box.x + box.width && y + height >= box.y + box.height));
  await list.getByText('Not searched').waitFor();
  await list.getByRole('button',{name:'Try again'}).waitFor();
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/web-pages-search.png'});
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await list.waitFor({state:'hidden'});
  await placed(1,({box,covers}) => box && !covers.length);
  await shown('.address').focus();
  await page.keyboard.press('Control+F');
  await bar.waitFor();
  const high = (await bar.boundingBox()).height;
  await placed(1,({box,covers}) => box && !covers.length && box.y >= before.y + high - 1);
  await page.keyboard.press('Escape');
  await placed(1,({box}) => box?.y === before.y);
  await page.waitForTimeout(400);

  // A dialog dims a picture of the page, and the page itself is out of view.
  const pictures = (await sent('picture')).length;
  await page.keyboard.press('Control+Shift+P');
  await page.keyboard.type('Export Session');
  await page.keyboard.press('Enter');
  await at('#dialog').waitFor();
  await pictureAfter(pictures);
  await answer(1,'picture',{url:DOT});
  await placed(1,place => !place.box);
  assert.match(await shown('.site-place').evaluate(place => place.style.backgroundImage),/^url/);
  await page.keyboard.press('Escape');
  await placed(1,place => place.box);

  // The window around the chats has menus, dialogs and tooltips of its own, in shadow trees.
  await placed(1,({box,covers}) => box && !covers.length);
  await page.waitForTimeout(400);
  const asked = (await sent('picture')).length,near = (one,other) => ['x','y','width','height'].every(side => Math.abs(one[side] - other[side]) <= 1);
  await page.evaluate(() => {
    fromApp({type:'update',version:'0.1.7',commit:'aaaaaaaaaaaa',checkedAt:'2026-12-26T09:00:00Z',work:null,ready:{version:'0.1.8',commit:'bbbbbbbbbbbb'},error:null});
  });
  await page.locator('#updateButton').click();
  await page.evaluate(() => fromApp({type:'update_losses',losses:['A draft with files or quotes is lost.']}));
  const question = await page.locator('dialog[open]').boundingBox();
  assert.ok(question.x + question.width > stage.x - 200,'The question lies over the page');
  // The question shows through the page until the picture is there.
  await placed(1,({covers}) => covers?.some(cover => near(cover,question)));
  await pictureAfter(asked);
  await answer(1,'picture',{url:DOT});
  await placed(1,place => !place.box);
  await page.keyboard.press('Escape');
  await placed(1,({box,covers}) => box && !covers.length);

  // A chat from the sidebar over the page: the preview of its place glides, and the hole is where it stops.
  const row = await page.locator('.shell #projects').getByTitle('Open Website',{exact:true}).boundingBox();
  const area = await page.locator('.panes').boundingBox();
  await page.mouse.move(row.x + 60,row.y + row.height / 2);
  await page.mouse.down();
  await page.mouse.move(row.x + 70,row.y + row.height / 2 + 4);
  await page.mouse.move(area.x + area.width / 2,area.y + area.height * .95,{steps:4});
  await page.mouse.move(area.x + area.width * .95,area.y + area.height / 2,{steps:4});
  await page.waitForTimeout(400);
  const preview = await page.locator('.shell .drop-preview').first().boundingBox();
  await placed(1,({covers}) => covers?.some(cover => near(cover,preview)));
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await placed(1,({box,covers}) => box && !covers.length);

  // The tooltip of a link at the edge of the chat reaches over the page, and leaves no hole behind.
  await at('#chat').evaluate(chat => {
    chat.querySelector('.response').insertAdjacentHTML('beforeend','<p class="edge-link" style="text-align:right"><a href="https://example.org/a-long-address-that-makes-a-wide-tooltip">x</a></p>');
  });
  await at('.edge-link a').hover();
  const tooltip = await at('.tooltip').boundingBox();
  await placed(1,({covers}) => covers?.some(cover => near(cover,tooltip)));
  await page.mouse.move(5,5);
  await placed(1,({box,covers}) => box && !covers.length);

  // A look for menus takes many ms, so the text of an answer leads to none. Elements that only leave the document do.
  const looks = () => at('#chat').evaluate(() => window.looks ?? 0);
  await at('#chat').evaluate(() => {
    const look = Document.prototype.elementFromPoint;
    Document.prototype.elementFromPoint = function(...point) {
      window.looks = (window.looks ?? 0) + 1;
      return look.apply(this,point);
    };
  });
  await page.waitForTimeout(400);
  const calm = await looks();
  await at('#chat').evaluate(async chat => {
    for (let i = 0; i < 20; i++) {
      chat.querySelector('.response').insertAdjacentHTML('beforeend','<p class="streamed">More text</p>');
      await new Promise(requestAnimationFrame);
    }
    chat.querySelectorAll('.streamed').forEach(part => part.remove());
  });
  await page.waitForTimeout(200);
  assert.equal(await looks(),calm,'The text of an answer starts a look for menus');
  const lay = style => at('body').evaluate((body,style) => {
    const layer = document.createElement('div');
    layer.className = 'laid';
    layer.style.cssText = style;
    body.append(layer);
  },style);
  const lift = () => at('.laid').evaluate(layer => layer.remove());
  await lay('position:fixed;z-index:999;right:90px;top:300px;width:120px;height:80px');
  await placed(1,({covers}) => covers?.length === 1);
  await lift();
  await placed(1,({box,covers}) => box && !covers.length);
  // A dialog beside the page, and only its backdrop covers the page.
  const shots = (await sent('picture')).length;
  await page.waitForTimeout(400);
  await at('body').evaluate(body => {
    const dialog = document.createElement('dialog');
    dialog.className = 'laid';
    dialog.style.cssText = 'margin:200px 0 0 20px;width:100px;height:60px';
    body.append(dialog);
    dialog.showModal();
  });
  await pictureAfter(shots);
  await answer(1,'picture',{url:DOT});
  await placed(1,place => !place.box);
  await lift();
  await placed(1,({box,covers}) => box && !covers.length);

  // A link in the chat opens a tab. A page that is open comes to the front. Ctrl leads out of the app.
  await at('#chat').evaluate(chat => {
    chat.querySelector('.response').insertAdjacentHTML('beforeend','<p><a href="https://example.org/a">other</a> <a href="https://example.com">same</a></p>');
  });
  const link = name => at('#chat .response a').filter({hasText:name});
  await link('other').click();
  assert.equal((await sent('go',2))[0].url,'https://example.org/a');
  await loaded(2,'https://example.org/a','Other');
  await placed(1,place => !place.box);
  await link('same').click();
  await placed(1,place => place.box);
  assert.equal((await sent('open')).length,2);
  await link('other').click({modifiers:['Control']});
  assert.deepEqual(await page.evaluate(() => messages.filter(message => message.type === 'outside').map(message => message.url)),['https://example.org/a']);

  // A window that a site opens is a tab, and closes when the site closes it.
  const tabs = at('#paneTabs [role=tab]'),count = await tabs.count();
  await answer(1,'window',{opened:-1});
  await loaded(-1,'https://example.net/','Sign in');
  await tabs.filter({hasText:'Sign in'}).waitFor();
  await answer(-1,'closed');
  await tabs.filter({hasText:'Sign in'}).waitFor({state:'detached'});
  assert.equal(await tabs.count(),count);
  await page.waitForFunction(() => messages.some(message => message.op === 'close' && message.id === -1));

  // Another chat and a closed panel hide the page.
  await page.locator('.shell #projects').getByTitle('Open Website',{exact:true}).click();
  await placed(1,place => !place.box);
  await page.locator('.shell #projects').getByTitle(/^Open Backend( · |$)/).click();
  await placed(1,place => place.box);
  await page.keyboard.press('Control+J');
  await placed(1,place => !place.box);

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('The web pages keep to their place.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
