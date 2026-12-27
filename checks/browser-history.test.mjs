// The browsing history without a browser: what it keeps, what it forgets, what it suggests and how fast.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const openDatabase = require('./lib/extension-database.cjs');
const createHistory = require('../src/built-in/browser/history.js');
const { withoutSecrets } = require('../src/built-in/browser/secrets.js');
const DAY = 24 * 60 * 60 * 1000, START = Date.UTC(2026,5,1,12);

function start(file) {
  const database = openDatabase(file),clock = {now:START};
  const history = createHistory(database,() => clock.now);
  return {
    history,database,clock,
    async visit(times, ...pages) {
      for (let time = 0; time < times; time++) for (const [url,title] of pages) await history.record(url,title);
    },
    found:async text => (await history.suggest(text)).pages.map(({url}) => url),
    visits:async options => (await history.list({limit:100,...options})).map(({url}) => url)
  };
}
const SHOP = ['https://shop.example/','Lantern Shop'],CART = ['https://shop.example/cart','Cart'],NEWS = ['https://news.example/','News of the harbor'];

test('suggests by address and title, the frequent and recent pages first',async () => {
  const {visit,found,clock} = start();
  await visit(4,NEWS);
  clock.now += 60 * DAY;
  await visit(1,CART);
  await visit(3,SHOP);
  assert.deepEqual(await found('example'),[SHOP[0],CART[0],NEWS[0]]);
  assert.deepEqual(await found('HARBOR news'),[NEWS[0]]);
  assert.deepEqual(await found('https://shop.ex'),[SHOP[0],CART[0]]);
  assert.deepEqual(await found('nothing'),[]);
  assert.deepEqual(await found('  '),[]);
});

test('finds the letters of other alphabets and takes signs of SQL literally',async () => {
  const {history,found} = start(),address = 'https://wiki.example/' + encodeURIComponent('Маяк');
  await history.record(address,'Маяк в гавани');
  await history.record('https://sale.example/','100% off, o\'clock');
  assert.deepEqual(await found('МАЯК'),[address]);
  assert.deepEqual(await found('wiki.example/маяк'),[address]);
  assert.deepEqual(await found("o'clock"),['https://sale.example/']);
  assert.deepEqual(await found('0% o'),['https://sale.example/']);
  assert.deepEqual(await found('%'),['https://sale.example/']);
});

test('completes only a site that the user often opens',async () => {
  const {visit,history} = start();
  await visit(2,SHOP);
  assert.equal((await history.suggest('sho')).completed,null);
  await visit(1,CART);
  assert.deepEqual((await history.suggest('Sho')).completed,{text:'Shop.example',url:'https://shop.example/'});
  assert.equal((await history.suggest('https://sho')).completed.text,'https://shop.example');
  assert.equal((await history.suggest('shop.example/c')).completed,null);
  assert.equal((await history.suggest('op')).completed,null);
});

test('a removed page does not come back after a restart',async () => {
  const folder = mkdtempSync(join(tmpdir(),'circus-history-')),file = join(folder,'browser.db');
  try {
    const first = start(file);
    await first.visit(2,SHOP,CART);
    await first.history.remove(SHOP[0]);
    first.database.close();
    const second = start(file);
    assert.deepEqual(await second.found('shop'),[CART[0]]);
    assert.deepEqual(await second.visits(),[CART[0],CART[0]]);
    // One visit less, then the page itself.
    for (const { id } of await second.history.list({limit:10})) await second.history.removeVisit(id);
    assert.deepEqual(await second.found('cart'),[]);
    await second.visit(1,NEWS);
    await second.history.clear();
    assert.deepEqual([await second.found('news'),await second.visits()],[[],[]]);
    second.database.close();
  } finally {
    rmSync(folder,{recursive:true});
  }
});

test('forgets a visit after 90 days, and the page with its last visit',async () => {
  const {visit,found,visits,clock} = start();
  await visit(1,SHOP,NEWS);
  clock.now += 89 * DAY;
  await visit(1,SHOP);
  assert.deepEqual(await visits(),[SHOP[0],NEWS[0],SHOP[0]]);
  clock.now += 2 * DAY;
  assert.deepEqual(await visits(),[SHOP[0]]);
  await visit(1,CART);
  assert.deepEqual(await found('news'),[]);
  assert.deepEqual(await found('shop'),[CART[0],SHOP[0]]);
});

test('lists the visits in parts and searches them',async () => {
  const {history,visit,visits,clock} = start();
  // Many visits in the same millisecond must not repeat or get lost between two parts.
  await visit(3,SHOP,CART);
  clock.now += DAY;
  await visit(1,NEWS);
  const ids = [];
  for (let last; ;) {
    const part = await history.list({after:last,limit:2});
    ids.push(...part.map(({id}) => id));
    last = part.at(-1);
    if (part.length < 2) break;
  }
  assert.deepEqual(ids,[7,6,5,4,3,2,1]);
  assert.deepEqual(await visits({search:'CART shop'}),[CART[0],CART[0],CART[0]]);
});

test('a later title replaces the earlier one',async () => {
  const {history,found} = start();
  await history.record(...SHOP);
  await history.rename(SHOP[0],'Open until six');
  assert.deepEqual(await found('until six'),[SHOP[0]]);
  assert.deepEqual(await found('lantern'),[]);
});

test('an address in place of the title is no title',async () => {
  const {history} = start();
  await history.record('https://files.example/list?page=2','files.example/list?page=2');
  await history.record('https://tcp.example/','TCP/IP');
  await history.record('https://news.example/','news.example');
  assert.deepEqual((await history.list({limit:3})).map(({title}) => title),['news.example','TCP/IP','']);
});

test('a failed start of the database is tried again',async () => {
  const {database} = start();
  let fails = true;
  const history = createHistory({run:statements => fails ? Promise.reject(new Error('The disk is full.')) : database.run(statements)});
  await assert.rejects(history.record(...SHOP),/disk is full/);
  fails = false;
  await history.record(...SHOP);
  assert.equal((await history.suggest('shop')).pages.length,1);
});

const RANDOM = 'Qx81kd0ZpWm3Lr7TnBv2',JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJtaXJhIn0.c2lnbmF0dXJl';
const SECRETS = {
  'https://app.example/callback?code=4/0AX4XfWh-abc123DEF456&state=xyzABC123xyzABC123&scope=email':'https://app.example/callback?code=&state=&scope=email',
  [`https://app.example/reset_password?reset_password_token=${RANDOM}`]:'https://app.example/reset_password?reset_password_token=',
  [`https://app.example/accounts/reset/MQ/c5x2q1-0f3e9a1b2c3d4e5f6071/`]:'https://app.example/accounts/reset/MQ/',
  [`https://app.example/reset/${RANDOM}`]:'https://app.example/reset/',
  [`https://archive.example/web/2020/https://app.example/reset/${RANDOM}`]:'https://archive.example/web/2020/https://app.example/reset/',
  [`https://app.example/magic-link/${JWT}`]:'https://app.example/magic-link/',
  [`https://app.example/verify?t=${RANDOM}&lang=en`]:'https://app.example/verify?t=&lang=en',
  [`https://app.example/welcome?jwt=${JWT}`]:'https://app.example/welcome?jwt=',
  [`https://app.example/welcome?whatever=${JWT}`]:'https://app.example/welcome?whatever=',
  [`https://app.example/unsubscribe?${RANDOM}`]:'https://app.example/unsubscribe',
  'https://app.example/login?otp=123456':'https://app.example/login?otp=',
  'https://app.firebaseapp.example/__/auth/action?mode=resetPassword&oobCode=ABC123def456GHI789&apiKey=AIzaSyA1&lang=en':'https://app.firebaseapp.example/__/auth/action?mode=resetPassword&oobCode=&apiKey=&lang=en',
  'https://idp.example/sso?SAMLRequest=fZJNT8MwDIbvSPyHKPe26&RelayState=token%3D1':'https://idp.example/sso?SAMLRequest=&RelayState=',
  'https://files.example/a.zip?X-Amz-Signature=fe5f80f7&X-Amz-Credential=AKIA1&partNumber=2':'https://files.example/a.zip?X-Amz-Signature=&X-Amz-Credential=&partNumber=2',
  [`https://app.example/#access_token=${JWT}&token_type=bearer`]:'https://app.example/',
  [`https://app.example/#/reset/${RANDOM}`]:'https://app.example/#/reset/',
  [`https://app.example/#/reset?token=${RANDOM}&next=home`]:'https://app.example/#/reset?token=&next=home',
  [`https://app.example/#!/login?token=${RANDOM}`]:'https://app.example/#!/login?token=',
  [`https://app.example/login?next=${encodeURIComponent(`https://app.example/join?token=${RANDOM}`)}`]:'https://app.example/login?next=',
  'https://mira:hunter2@app.example/':'https://app.example/',
  'https://team.example/invite/x7Kp2mQ9':'https://team.example/invite/',
  [`https://code.example/password_reset/${RANDOM}`]:'https://code.example/password_reset/',
  [`https://app.example/session/email-login/${RANDOM}`]:'https://app.example/session/email-login/',
  [`https://app.example/#!/verify_email/${RANDOM}`]:'https://app.example/#!/verify_email/',
  [`https://chat.example/t/team/shared_invite/zt-1a2b3c4d5-${RANDOM}`]:'https://chat.example/t/team/shared_invite/',
  [`https://app.example/welcome?tokenId=${RANDOM}`]:'https://app.example/welcome?tokenId='
};
const ORDINARY = [
  'https://shop.example/item?id=12345&color=red','https://docs.example/auth/docs/getting-started-2024','https://docs.example/auth/oauth2-guide-v2',
  'https://rates.example/?code=EUR','https://list.example/?key=title&state=open','https://www.google.com/search?q=reset+password+token','https://video.example/watch?v=dQw4w9WgXcQ',
  'https://news.example/2026/05/31/harbor-lights-1234567','https://app.example/login','https://app.example/#/projects/42?tab=files','https://search.example/?q=eyelet%20curtains&page=2',
  'https://drive.example/open?id=1AbCdEfGhIjKlMnOpQrStUvWx','https://store.example/apps/details?id=com.company.app2go','https://docs.example/password-manager/getting-started',
  'https://code.example/team/app/commit/0f3e9a1b2c3d4e5f60718293a4b5c6d7e8f90123','https://archive.example/web/2020/https://app.example/login'
];
test('keeps no secret of a one-time link',async () => {
  for (const [address,kept] of Object.entries(SECRETS)) assert.equal(withoutSecrets(address),kept);
  for (const address of ORDINARY) assert.equal(withoutSecrets(address),address);
  assert.equal(withoutSecrets('https://docs.example/guide#install'),'https://docs.example/guide');

  // Nothing of it is in the file either.
  const folder = mkdtempSync(join(tmpdir(),'circus-history-')),file = join(folder,'browser.db');
  try {
    const {history,database} = start(file);
    for (const address of Object.keys(SECRETS)) await history.record(address,'Welcome');
    // A page without a title has its address as the title.
    for (const address of Object.keys(SECRETS)) await history.record(address,address.replace('https://',''));
    database.close();
    const bytes = readFileSync(file,'latin1');
    for (const secret of [RANDOM,JWT,'hunter2','0AX4XfWh','123456']) assert.ok(!bytes.includes(secret),secret + ' is in the file');
  } finally {
    rmSync(folder,{recursive:true});
  }
});

test('answers fast with 100,000 visits',async context => {
  const {history,database,clock} = start();
  await history.list({limit:1});
  const count = 100_000,pages = 40_000;
  await database.run([
    {sql:`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ?)
      INSERT INTO pages (url, title, site, text) SELECT 'https://' || site || path, title, site, site || path || char(10) || lower(title)
      FROM (SELECT 'site' || (i % 900) || '.example' AS site, '/page/' || i AS path, 'Page ' || i || ' of the harbor' AS title FROM n)`,values:[pages]},
    {sql:'WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ?) INSERT INTO visits (page, time) SELECT 1 + (i * 7919) % ?, ? - i * 60000 FROM n',values:[count,pages,clock.now]},
    {sql:`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 2000)
      INSERT INTO bookmarks (url, title, site, text, page) SELECT url, title, site, text, url FROM pages WHERE id IN (SELECT i * 20 FROM n)`}
  ]);
  const measure = async (name, run) => {
    const times = [];
    for (let time = 0; time < 9; time++) {
      const from = performance.now();
      await run();
      times.push(performance.now() - from);
    }
    const middle = times.sort((a,b) => a - b)[4];
    context.diagnostic(`${name}: ${middle.toFixed(1)} ms`);
    // Loose, for a busy machine. A person notices about 100 ms.
    assert.ok(middle < 100,`${name} takes ${middle} ms`);
  };
  await measure('one letter',() => history.suggest('s'));
  await measure('three words',() => history.suggest('harbor page 399'));
  await measure('no match',() => history.suggest('nothing like this'));
  await measure('record',() => history.record(...SHOP));
  await measure('first part of the list',() => history.list({limit:100}));
  await measure('search in the list',() => history.list({search:'399 harbor',limit:100}));
});
