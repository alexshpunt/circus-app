// One isolated profile for a sample of each built-in look. No personal files or settings.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {drawings} = require('./lib/theme-contrast.cjs');

const {mkdtempSync,rmSync,readFileSync} = require('node:fs');
const {join} = require('node:path');
const {tmpdir} = require('node:os');

// The prototype shows sample artwork, not the separate page that owns the viewer controls.
// Exercise both sides of that boundary, without downloading a Studio package.
async function checkViewer(page) {
  const studio = 'https://studio.test',source = name => readFileSync(join(__dirname,'../src/built-in/creative-studio',name),'utf8');
  await page.route('https://chat.test/',route => route.fulfill({contentType:'text/html',body:'<!doctype html><body>'}));
  await page.route(studio+'/**',route => route.fulfill({contentType:'text/html',body:`<!doctype html>
    <style>${source('server/parts/circus.css')}${source('server/parts/viewer.css')}</style>
    <button class="minibtn">Play</button>
    <script type="module">${source('server/parts/frame-page.js')}
      framePage({}).ready();
    </script>`}));
  await page.goto('https://chat.test/');
  await page.addScriptTag({content:'const module = {};'+source('viewer.js')});
  await page.addScriptTag({content:require('./lib/palettes.cjs').painter});
  await page.evaluate(address => {
    paintTheme(document.documentElement,{style:'Minimal',mode:'Dark',palette:'Mist',accent:'#188275',radius:2});
    const view = createView({},{name:'sample'},{review:{annotations:[]},need(run) {run(address);return () => {}}});
    document.body.append(view.root);
  },studio);
  const viewer = page.frameLocator('iframe'),button = viewer.locator('.minibtn').first();
  await button.waitFor();
  assert.equal(new URL(await page.locator('iframe').getAttribute('src')).searchParams.get('studio'),'ink');
  await viewer.locator('html[data-style=Minimal][data-theme=ink][data-palette=Mist][data-accent]').waitFor();
  assert.equal(await button.evaluate(el => getComputedStyle(el).borderRadius),'2px');
  const colors = () => button.evaluate(el => ['--bg','--accent'].map(key => getComputedStyle(el).getPropertyValue(key).trim()));
  assert.deepEqual(await colors(),['#161b25','#188275']);
  const before = await button.evaluate(() => performance.timeOrigin);
  await page.evaluate(() => paintTheme(document.documentElement,{style:'Circus',mode:'Dark',palette:'Paper',accent:'Auto'}));
  await viewer.locator('html[data-style=Circus][data-theme=ink]:not([data-accent])').waitFor();
  assert.deepEqual(await colors(),['#282828','#d8a657']);
  assert.ok(await button.evaluate(el => getComputedStyle(el).getPropertyValue('--panel-accent').trim()));
  await page.evaluate(() => paintTheme(document.documentElement,{style:'Circus',mode:'Light',palette:'Paper',accent:'Auto'}));
  await viewer.locator('html[data-theme=paper]').waitFor();
  assert.equal(await button.evaluate(el => getComputedStyle(el).borderRadius),'6px');
  assert.equal(await button.evaluate(() => performance.timeOrigin),before);
}

let context;
async function check(profile) {
  let page,app,shell,preview;
  const errors = [],url = pathToFileURL('prototype.html').href+'#projects';
  async function start() {
    await context?.close();
    context = await chromium.launchPersistentContext(profile,{executablePath:process.env.CHROMIUM_PATH,viewport:{width:1250,height:840}});
    page = context.pages()[0];
    page.setDefaultTimeout(5000);
    page.on('pageerror',error => {errors.push(error.message);console.error(error.message)});
    app = appOf(page);
    shell = page.locator('.shell');
    preview = app.locator('.theme-preview');
    await page.goto(url);
  }
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/themes-'+name+'.png'});
  };
  const button = key => app.locator('[data-theme-action='+key+']');
  const picker = key => app.locator('[data-theme-pick='+key+']');
  const open = async () => {
    await app.locator('#foot button[title^="Settings"]').click();
    await app.locator('#sections button',{hasText:'Themes'}).click();
    await preview.waitFor();
  };
  async function pick(key,value) {
    await picker(key).click();
    await app.locator('.pop.show .pop-row',{hasText:value}).click();
  }
  async function verify(style,theme,palette) {
    const expected = [style,theme,palette];
    for (const root of [shell,app.locator('html')]) {
      assert.deepEqual(await root.evaluate(({dataset:d}) => [d.style,d.theme,d.palette]),expected);
    }
    const surface = root => root.evaluate(el => getComputedStyle(el).getPropertyValue('--bg'));
    assert.equal(await surface(shell),await surface(app.locator('html')));
  }
  async function tent(root,style) {
    const visible = root.locator('svg > g:visible');
    assert.equal(await visible.getAttribute('class'),(style === 'Circus' ? 'circus' : 'minimal')+'-tent');
    return visible.locator('path').first().evaluate(path => getComputedStyle(path).fill);
  }
  const upload = content => app.locator('.settings-page input[type=file]').setInputFiles({
    name:'sample.json',mimeType:'application/json',buffer:Buffer.from(content)
  });
  await start();
  await require('./lib/sidebar-contrast.cjs')(page);
  await require('./lib/sign-contrast.cjs')(page);
  await require('./lib/theme-contrast.cjs').mascots(page,app);
  // The contrast check leaves the pointer on Website. Its tooltip can take the title.
  await app.locator('#projects .row.topic .primary').filter({hasText:'Website'}).click();
  await app.locator('#chat').getByText(/pricing page/).first().waitFor();
  const composer = () => app.locator('#composer').evaluate(el => {
    const size = selector => {
      const button = el.querySelector(selector);
      return [button.offsetWidth,button.offsetHeight];
    };
    return {input:el.querySelector('#input').offsetWidth,attach:size('#attach'),send:size('#send')};
  });
  const raised = await composer();
  assert.deepEqual(raised.attach,[33,33]);
  await open();
  await verify('Circus','paper','Paper');
  await shot('default');
  const projectPicture = () => app.locator('#projects #list .project-icon image').first().getAttribute('href');
  const picture = await projectPicture();
  async function checkIcons(style) {
    const icons = style === 'Terminal' ? 'Nerd' : style;
    const tree = app.locator('#projects #tree');
    await tree.locator('.project-icon:visible').first().waitFor();
    await tree.locator('.harness:visible').first().waitFor();
    await tree.locator('#clowns .harness:visible').first().waitFor();
    assert.equal(await tree.locator('img.harness').count(),0);
    // The portrait of a clown has no character, so it keeps its lines.
    await drawings(shell.locator(`:is(.project-icon,.harness):visible > svg${icons === 'Nerd' ? '[style*="--glyph"]' : ':has(image)'}`),icons,2);
    await drawings(app.locator('.find-options > svg'),icons);
    assert.equal(await projectPicture(),picture);
  }
  await require('./lib/theme-contrast.cjs')({app,pick,button});
  assert.equal(await projectPicture(),picture);
  assert.ok(await preview.locator('.theme-chat .in-chat').evaluate(el =>
    parseFloat(getComputedStyle(el).paddingLeft) > el.previousElementSibling.offsetLeft + el.previousElementSibling.offsetWidth));
  await picker('style').focus();
  for (const key of ['Enter','ArrowDown','Enter']) await page.keyboard.press(key);
  await preview.locator('.minimal-tent').waitFor();
  await verify('Circus','paper','Paper');
  await button('cancel').click();
  assert.equal(await preview.getAttribute('data-style'),'Circus');
  await pick('style','Minimal');
  await button('apply').click();
  await page.keyboard.press('Escape');
  await checkIcons('Minimal');
  const compact = await composer();
  assert.deepEqual(compact.attach,[24,24]);
  assert.deepEqual(compact.send,raised.send);
  assert.ok(compact.input > raised.input,'The field gets the space from the flat buttons');
  const menu = app.locator('#chatOptions');
  assert.deepEqual(await menu.evaluate(el =>
    [el.offsetWidth,el.offsetHeight,getComputedStyle(el,'::before').backgroundColor]),[28,28,'rgba(0, 0, 0, 0)']);
  const current = app.locator('#projects #list .row.current');
  assert.deepEqual(await current.evaluate(el =>
    [getComputedStyle(el).backgroundColor,getComputedStyle(el.querySelector('.name')).fontWeight]),['rgb(227, 236, 255)','500'],'The chat in use has the one blue fill, and its name is a little stronger');
  await app.locator('#chatOptions').click();
  const options = app.locator('.chat-options');
  await options.waitFor();
  await shot('Minimal-Paper-options');
  // A thin outline separates the flat menu from the chat. No highlight or diffuse shadow.
  assert.equal(await options.evaluate(el => getComputedStyle(el).backgroundImage),'none');
  assert.notEqual(await options.evaluate(el => getComputedStyle(el).boxShadow),'none');
  assert.ok(await options.evaluate(el =>
    CSS.supports('box-shadow',getComputedStyle(el).getPropertyValue('--quiet-edge')+',0 1px 2px #0002')));
  const relief = () => app.locator('html').evaluate(el =>
    // Paper also has a soft shadow below the message field, in --lift and --dent.
    ['--composer-shadow','--ambient'].map(key => getComputedStyle(el).getPropertyValue(key)));
  const flat = await relief();
  await page.keyboard.press('Escape');
  await open();
  await pick('palette','Mist');
  await app.locator('.theme-accent input[value=Teal]').click();
  let lightFill;
  for (const style of ['Circus','Terminal','Minimal']) for (const mode of ['Light','Dark']) {
    await pick('style',style);
    await pick('mode',mode);
    const fill = await tent(preview.locator('.theme-logo'),style);
    if (mode === 'Light') lightFill = fill;
    else assert.notEqual(fill,lightFill);
    if (style === 'Minimal' && mode === 'Dark') await app.locator('#themeName').fill('Harbor');
    await button('apply').click();
    await verify(style,mode === 'Dark' ? 'ink' : 'paper','Mist');
    assert.equal(await shell.evaluate(el => el.style.getPropertyValue('--accent')),'#188275');
    if (style === 'Minimal') assert.deepEqual(await relief(),flat);
    await picker('palette').click();
    await shot(style+'-'+mode);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await app.locator('#chat').waitFor();
    assert.equal(await tent(app.locator('.circus-brand:visible'),style),fill);
    await checkIcons(style);
    await shot(style+'-'+mode+'-chat');
    if (mode === 'Dark') {
      await require('./lib/panel.cjs').openView(app,'Files');
      const files = app.locator('#docFiles');
      await files.waitFor();
      await shot(style+'-files');
      if (!await files.locator('.file-tree').isVisible()) await files.locator('.files-toggle').click();
      const assets = files.getByRole('button',{name:'Show only assets'});
      await assets.click();
      await files.getByText('parcel-drop',{exact:true}).first().waitFor();
      await drawings(assets.locator('svg'),style === 'Terminal' ? 'Nerd' : style);
      await drawings(files.locator('.tree-row:not([aria-expanded]) > .ico > svg'),style === 'Terminal' ? 'Nerd' : style,6);
      await assets.click();
      await page.keyboard.press('Control+j');
      await app.locator('#panelHeader').waitFor({state:'hidden'});
    }
    await open();
  }
  await button('default').click();
  await button('apply').click();
  await start();
  await open();
  await verify('Circus','paper','Paper');
  await pick('saved','Harbor');
  await button('apply').click();
  await start();
  await open();
  await verify('Minimal','ink','Mist');
  await page.setViewportSize({width:420,height:810});
  await upload('{"style":"Minimal","radius":-1}');
  await app.locator('.settings-page .settings-error:not(:empty)').waitFor();
  await verify('Minimal','ink','Mist');
  await upload('{"style":"Circus","radius":0,"mascots":"Minimal"}');
  await app.locator('.theme-preview[data-style=Circus] .minimal-tent').waitFor();
  await button('apply').click();
  await verify('Circus','paper','Paper');
  assert.equal(await shell.getAttribute('data-mascots'),'Minimal');
  assert.equal(await picker('style').evaluate(el => getComputedStyle(el).borderRadius),'0px');
  assert.ok(await app.locator('.settings-page').evaluate(el => el.scrollWidth <= el.clientWidth));
  await shot('narrow');
  const download = page.waitForEvent('download');
  await button('export').click();
  const file = await download;
  assert.deepEqual(JSON.parse(readFileSync(await file.path(),'utf8')),{style:'Circus',radius:0,mascots:'Minimal'});
  await button('previous').click();
  await button('apply').click();
  await verify('Minimal','ink','Mist');
  await button('default').click();
  await button('apply').click();
  await verify('Circus','paper','Paper');
  assert.equal(await shell.getAttribute('data-mascots'),'Circus');
  // Code and terminals follow the palette, until they get one of their own.
  const token = key => shell.evaluate((el,name) => getComputedStyle(el).getPropertyValue(name).trim(),'--'+key);
  await pick('palette','Dracula');
  await pick('mode','Dark');
  await button('apply').click();
  await verify('Circus','ink','Dracula');
  assert.equal(await token('term-bg'),'#282a36');
  assert.equal(await token('code-word'),'#ff79c6');
  await picker('terminals').click();
  await page.keyboard.type('solar');
  await page.keyboard.press('Enter');
  await pick('code','Nord');
  await button('apply').click();
  await verify('Circus','ink','Dracula');
  assert.equal(await token('term-bg'),'#002b36');
  assert.notEqual(await token('code-word'),'#ff79c6');
  await shot('Dracula');
  await checkViewer(page);
  assert.deepEqual(errors,[]);
  console.log('Both styles and modes, preview, saved choices, restart, file retry, export and restore.');
}

const profile = mkdtempSync(join(tmpdir(),'circus-themes-'));
check(profile).finally(async () => {
  try {await context?.close()} finally {rmSync(profile,{recursive:true,force:true})}
}).catch(error => {
  console.error(error);
  process.exit(1);
});
