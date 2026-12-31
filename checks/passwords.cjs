// Settings → Passwords and the key in the bar of a web page. The check answers in place of windows/PasswordDesk.cs and
// fills the forms with the script that the app puts into each page. All accounts and passwords here are made up.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative} = require('./lib/native.cjs');
const {openView} = require('./lib/panel.cjs');
const hostSites = require('./lib/site-host.cjs');

const ORIGIN = 'https://shop.example.com',SECRET = 'synthetic-secret-7f3a';
const LOGIN = {origin:ORIGIN,username:'mira@example.com',password:SECRET};
const form = fields => `<form action="/sent">${fields}<button>Sign in</button></form>`;
const PAGES = {
  '/login':'<input name="q" value="search">' + form('<input name="email" type="email"><input name="pass" type="password">'),
  '/first-step':form('<input name="q"><input name="identifier"><input type="password" name="hidden" style="opacity:0">'),
  '/new-account':form('<input name="user"><input type="password" name="one"><input type="password" name="two">'),
  '/change':form('<input type="password" name="old" autocomplete="current-password"><input type="password" name="new" autocomplete="new-password">'),
  '/shadow':'<div id="host"></div><script>host.attachShadow({mode:"open"}).innerHTML = \'<form><input name="user"><input type="password" name="pass"></form>\'</script>',
  '/removes':form('<input name="user" oninput="document.querySelector(\'[name=pass]\').remove()"><input type="password" name="pass">'),
  '/framed':'<iframe src="https://other.example.org/login" width="400" height="200"></iframe>',
  '/plain':'<h1>No form</h1>'
};
const FILE = {
  offer:4,file:'export.csv',duplicates:2,withoutAddress:1,withoutPassword:1,unreadable:0,
  logins:[
    {origin:ORIGIN,username:'mira@example.com',replaces:false},
    {origin:ORIGIN,username:'<b>work</b>',replaces:true},
    {origin:'https://wiki.example.net:8443',username:'',replaces:false}
  ]
};

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const context = await browser.newContext({viewport:{width:1500,height:900}}),errors = [];
    const sent = [];
    await context.route(/^https:\/\/(shop|other)\.example/,route => {
      const url = new URL(route.request().url());
      if (url.pathname === '/sent') sent.push(url.href);
      const headers = url.pathname === '/sandboxed' ? {'content-security-policy':'sandbox allow-scripts allow-forms'} : {};
      return route.fulfill({contentType:'text/html',headers,body:PAGES[url.pathname === '/sandboxed' ? '/login' : url.pathname] ?? ''});
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror',error => errors.push(error.message));
    const {sites} = await hostSites(context,page);

    // The answers of the app. A test can hold one back or make it fail.
    let saved = [{id:7,origin:ORIGIN,username:'old'}],chosen = FILE,failure = null,held = null;
    const asked = [];
    const ops = {
      list:() => saved,
      choose:() => chosen,
      cancel:() => null,
      async import({logins}) {
        await held;
        saved = [...saved,...logins.map(index => ({id:100 + index,...FILE.logins[index]}))];
        return saved;
      },
      remove:({account}) => (saved = saved.filter(({id}) => id !== account)),
      async accounts({page}) {
        const site = sites.get(page),{origin} = new URL(site.page.url());
        return {origin,document:site.document(),accounts:saved.filter(account => account.origin === origin).map(({id,username}) => ({id,username}))};
      },
      async fill({page,document}) {
        const site = sites.get(page);
        return site.document() === document ? site.signIn(document,LOGIN) : 'gone';
      }
    };
    await page.exposeBinding('askPasswords',async (_,message) => {
      asked.push(message);
      const answer = failure ? {error:failure} : {result:await ops[message.op](message)};
      await page.evaluate(message => fromApp(message),{type:'passwords',id:message.id,...answer});
    });
    await openNative(page,{pages:true,passwords:true});
    await page.evaluate(() => {
      const {webview} = chrome,{postMessage} = webview;
      webview.postMessage = message => {
        postMessage(message);
        if (message.type === 'passwords') askPasswords(message);
      };
    });
    const app = appOf(page),at = (selector,options) => app.locator(selector,options);
    const part = selector => at('.passwords ' + selector),press = name => part(`[data-do=${name}]`).click();
    const status = async text => {
      await part('[role=status]').filter({hasText:text}).waitFor();
      return part('[role=status]').innerText();
    };

    await at('#projects').getByTitle('Open Backend',{exact:true}).click();
    await at('#chat .bubble').first().waitFor();

    // The import: a look at the accounts first, then all or some of them.
    await page.keyboard.press('Control+,');
    await at('#sections').getByRole('button',{name:'Passwords'}).click();
    const savedRows = part('.password-saved li'),offered = part('.password-review li');
    await savedRows.filter({hasText:'old'}).waitFor();
    await press('choose');
    await offered.first().waitFor();
    assert.equal(await offered.count(),3);
    assert.match(await offered.nth(1).innerText(),/<b>work<\/b> · replaces the saved password/);
    assert.match(await offered.nth(2).innerText(),/wiki\.example\.net:8443\s+No username/);
    assert.match(await part('[data-skipped]').innerText(),/2 duplicates, 2 invalid \(1 without an HTTPS address, 1 without a password\)/);
    await at('#settings .breadcrumbs').getByTitle('Back to Passwords').click();
    await savedRows.first().waitFor();
    assert.deepEqual([asked.at(-1).op,asked.at(-1).offer,await savedRows.count()],['cancel',4,1],'a cancelled import changed something');

    await press('choose');
    await part('[data-all]').click();
    assert.ok(await part('[data-do=import]').isDisabled());
    await offered.nth(0).click();
    await offered.nth(2).click();
    assert.equal(await part('[data-all]').evaluate(input => input.indeterminate),true);
    failure = 'The disk is full.';
    await press('import');
    await part('.settings-error').filter({hasText:failure}).waitFor();
    assert.equal(await offered.count(),3,'a failed import lost the choice');
    failure = null;
    let release;
    held = new Promise(resolve => { release = resolve; });
    await press('import');
    await offered.nth(1).click();
    release();
    assert.match(await status('imported'),/^2 imported, 2 duplicates, 2 invalid[^]*export\.csv still has its passwords as plain text/);
    assert.deepEqual([asked.at(-1).offer,asked.at(-1).logins],[4,[0,2]]);
    assert.equal(await savedRows.count(),3);

    chosen = {...FILE,logins:[],duplicates:5};
    await press('choose');
    assert.match(await status('0 imported'),/^0 imported, 5 duplicates/);
    chosen = null;
    await press('choose');
    await part('[role=status]').filter({hasText:/^$/}).waitFor({state:'attached'});
    // The status goes at the start. The buttons come back with the answer.
    await part('[data-do=choose]:enabled').waitFor();

    await savedRows.filter({hasText:'old'}).getByRole('button').click();
    await at('.pop.show .pop-row',{hasText:'Remove'}).click();
    await savedRows.filter({hasText:'old'}).waitFor({state:'detached'});
    assert.equal(await savedRows.count(),2);
    await page.keyboard.press('Escape');

    // The menu of a web page.
    await openView(app,'Browser');
    const menu = at('.browser:visible .page-menu'),row = text => at('.pop.show .pop-row',{hasText:text}),toast = at('#toast');
    assert.ok(await menu.isDisabled());
    const accounts = async () => {
      await menu.click();
      await row('Fill in a saved password').click();
    };
    const site = () => sites.get(1);
    async function visit(address) {
      await at('.browser:visible .address').fill(address);
      await page.keyboard.press('Enter');
      while (site()?.page.url() !== address) await page.waitForTimeout(20);
      await site().page.waitForLoadState();
      // The app asks the script of the new page for messages before the key is of use.
      await page.waitForTimeout(150);
      // A page behind another one hardly draws.
      await page.bringToFront();
    }
    const values = () => site().page.evaluate(() => [...(document.querySelector('#host')?.shadowRoot ?? document).querySelectorAll('input')].map(input => input.value));
    async function fill() {
      await accounts();
      await row('mira@example.com').click();
      while (asked.at(-1).op !== 'fill') await page.waitForTimeout(20);
      await page.waitForTimeout(100);
    }
    await visit(ORIGIN + '/login');
    // The page of the app does not see a press in a real page. The app tells it with this event.
    await menu.click();
    await row('Open in your browser').waitFor();
    await page.evaluate(() => fromApp({type:'page',id:1,event:'focus'}));
    await at('.pop.show').waitFor({state:'hidden'});
    await fill();
    assert.deepEqual(await values(),['search','mira@example.com',SECRET]);
    await visit(ORIGIN + '/change');
    await fill();
    assert.deepEqual(await values(),[SECRET,'']);
    await visit(ORIGIN + '/shadow');
    await fill();
    assert.deepEqual(await values(),['mira@example.com',SECRET]);
    await visit(ORIGIN + '/first-step');
    await fill();
    assert.deepEqual(await values(),['','mira@example.com','']);
    await toast.filter({hasText:/username is filled in/}).waitFor();
    await visit(ORIGIN + '/new-account');
    await fill();
    assert.deepEqual(await values(),['mira@example.com','',''],'a new account got the saved password');
    await visit(ORIGIN + '/new-account');
    await site().page.locator('[name=one]').focus();
    await fill();
    assert.deepEqual(await values(),['mira@example.com',SECRET,''],'the chosen field did not get the password');
    await visit(ORIGIN + '/removes');
    await fill();
    assert.deepEqual(await values(),['mira@example.com']);
    await visit(ORIGIN + '/plain');
    await fill();
    await toast.filter({hasText:/no sign-in form/}).waitFor();

    // Only the page that the user chose for gets a password: not a frame, a sandbox, another site or a later page.
    await visit(ORIGIN + '/framed');
    await fill();
    assert.equal(await site().page.frames()[1].evaluate(() => document.querySelector('[type=password]').value),'');
    await visit(ORIGIN + '/sandboxed');
    await fill();
    assert.deepEqual(await values(),['search','','']);
    await visit(ORIGIN + '/login');
    await accounts();
    await row('mira@example.com').waitFor();
    await site().page.goto(ORIGIN + '/login?again');
    await page.waitForTimeout(200);
    await row('mira@example.com').click();
    await toast.filter({hasText:'The page changed'}).waitFor();
    assert.deepEqual(await values(),['search','','']);
    await visit('https://other.example.org/login');
    assert.equal(await site().signIn(site().document(),LOGIN),'gone');
    assert.deepEqual(await values(),['search','','']);
    await accounts();
    await at('.pop.show',{hasText:'No saved accounts for other.example.org'}).waitFor();
    assert.equal(await row('mira').count(),0);
    await row('Import passwords').click();
    assert.equal(await at('.settings-page h2').innerText(),'Passwords');
    assert.deepEqual(sent,[],'a form was sent');

    const told = await page.evaluate(() => JSON.stringify(messages) + document.documentElement.outerHTML);
    assert.ok(!told.includes(SECRET),'the interface has a password');
    assert.deepEqual(errors,[]);

    // The app before this feature has no passwords, and the page does not make them up.
    const older = await context.newPage();
    await openNative(older,{pages:true});
    await older.keyboard.press('Control+,');
    await appOf(older).locator('#sections').getByRole('button',{name:'Updates'}).waitFor();
    assert.equal(await appOf(older).locator('#sections').getByRole('button',{name:'Passwords'}).count(),0);
    console.log('Passwords come from a file after a look at it, and only the chosen page gets the chosen one.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
