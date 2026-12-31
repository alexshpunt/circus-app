const {hostWith,openPage} = require('catalog/settings').parts,{quiet} = require('catalog/extensions').parts;
const SHOP = 'https://lanterns.example/',DOCS = 'https://developer.example.com/guides/idempotent-requests',LOCAL = 'http://localhost:3000/checkout';
const LONG = 'A very long title of a page about the repair of old brass lamps, their shades and their switches, for the shop in the old town';
const MIN = 60_000,DAY = 24 * 60 * MIN;

// The database of the history and the bookmarks, as the Windows app keeps it. It knows only the questions of the browser.
const VISITS = [[1,SHOP,'Lantern Goods'],[4,DOCS,'Idempotent requests'],[9,LOCAL,'Checkout'],[30,'https://search.example.com/?q=payment+retry','payment retry · Search'],
  [1441,SHOP + 'harbor-lamp','Harbor lamp'],[1500,'https://wiki.example.net/' + 'a-long-part-of-the-address/'.repeat(5),LONG],[1600,'https://status.example.org/',''],[5 * 1440,DOCS,'Idempotent requests']];
const SAVED = [[DOCS,'Idempotent requests'],[SHOP,'Lantern Goods'],['https://wiki.example.net/lamps',LONG],['https://status.example.org/','']];
const siteOf = url => new URL(url).host;
/** visits: [minutes ago, url, title]. fails: the errors of the questions that have this text in them. isSlow: no answer comes. */
function database({visits = VISITS,saved = SAVED,fails = {},isSlow} = {}) {
  let past = visits.map(([ago,url,title], at) => ({id:visits.length - at,time:Date.now() - ago * MIN,url,title}));
  let kept = saved.map(([url,title], at) => ({id:saved.length - at,url,title}));
  const has = (row, words) => words.every(word => `${row.url} ${row.title}`.toLowerCase().includes(word));
  const page = url => ({url,title:past.find(row => row.url === url).title,site:siteOf(url),count:past.filter(row => row.url === url).length * 3,last:Date.now() - DAY});
  function rows({sql,values = []}) {
    for (const [part,text] of Object.entries(fails)) if (sql.includes(part)) throw new Error(text);
    if (sql.startsWith('SELECT 1 FROM bookmarks')) return kept.filter(({url}) => url === values[0]);
    if (sql.startsWith('SELECT id, url, title FROM bookmarks')) return kept.filter(row => row.id < values[0] && has(row,values.slice(1,-1))).slice(0,values.at(-1));
    if (sql.startsWith('SELECT bookmarks.url')) return kept.filter(row => has(row,values)).map(row => ({...row,site:siteOf(row.url),page:row.url,count:2,last:0}));
    if (sql.startsWith('SELECT visits.id')) return past.filter(row => (row.time < values[1] || row.time === values[1] && row.id < values[2]) && has(row,values.slice(3,-1))).slice(0,values.at(-1));
    if (sql.startsWith('SELECT url, title, site')) return [...new Set(past.map(({url}) => url))].map(page).filter(row => has(row,values.slice(0,-3)));
    if (sql.startsWith('SELECT site')) return [...new Set(past.map(({url}) => url))].map(page).filter(({site}) => site >= values[0] && site < values[1]);
    if (sql.startsWith('INSERT OR IGNORE INTO bookmarks')) kept = [{id:kept.length + 1,url:values[0],title:values[1]},...kept];
    if (sql.startsWith('DELETE FROM bookmarks')) kept = kept.filter(({url}) => url !== values[0]);
    if (sql.startsWith('DELETE FROM visits WHERE id')) past = past.filter(({id}) => id !== values[0]);
    if (sql === 'DELETE FROM visits') past = [];
    return [];
  }
  return ({statements}) => isSlow ? new Promise(() => {}) : statements.map(rows);
}

// The web pages. The Windows app paints them over the window, so here a picture stands at their place.
const picture = (title, isMarked) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" preserveAspectRatio="xMidYMin slice"><rect width="600" height="800" fill="#fff"/>${isMarked ? '<path d="M32 88h300v32H32Z" fill="#f6dfa6"/>' : ''}
  <g font-family="sans-serif" fill="#333"><text x="32" y="56" font-size="22" font-weight="700" fill="#a4541f">${title}</text><text x="32" y="112" font-size="28">Light for small rooms</text>
  <text x="32" y="144" font-size="15">Lamps that we repair for as long as you keep them.</text></g><g fill="#f8efe6">${[0,1,2].map(at => `<rect x="${32 + at * 184}" y="176" width="168" height="190" rx="10"/>`).join('')}</g>
  <g fill="#d99a2b">${[0,1,2].map(at => `<path d="M${96 + at * 184} 216h40l20 56h-80Z"/>`).join('')}</g></svg>`);
const TITLES = {[SHOP]:'Lantern Goods',[DOCS]:'Idempotent requests',[LOCAL]:'Checkout'};
// A text and a lamp in the picture, in its own pixels.
const WORDS = {x:32,y:88,width:300,height:32},BUTTON = {x:32,y:176,width:168,height:190};
const SITE = {};
/** answer(url): what the page says of itself, or nothing while it does not answer. */
const pagesOf = (answer = () => ({})) => {
  let state = {},shown;
  const tell = (id, event, data) => window.fromApp({type:'page',id,event,...data});
  const view = {x:0,y:0,width:600,height:800,full:[600,800]};
  return ({id,op,url,message}) => {
    // The script in the page: it finds the marks of the comments. SITE.choose() is a selection of the user there.
    const say = message => tell(id,'site',{message});
    if (op === 'tell') {
      if (message.settle) say({settled:{number:message.settle,view,content:null}});
      if (message.notes?.length) say({places:Object.fromEntries(message.notes.map(({id,place}) => [id,[place.element ? BUTTON : WORDS]])),whole:true});
      return;
    }
    if (op === 'go') {
      const own = answer(url);
      shown = own && !own.failed;
      state = own ? {url,title:TITLES[url] ?? url,loading:false,back:true,forward:false,...own} : {url,title:'',loading:true,back:false,forward:false};
      tell(id,'state',state);
      SITE.choose = chosen => say({chosen});
      if (shown && !own.isSilent) say({hello:true,view});
    }
    if (op === 'picture') tell(id,'picture',{url:shown ? picture(state.title) : ''});
  };
};
const world = ({data,answer,passwords,...rest} = {}) => ({...rest,start:{passwords:!!passwords,...rest.start},
  services:{databases:database(data),page:pagesOf(answer),...(passwords && {passwords:({op,...message}) => {
    if (!passwords[op]) return new Promise(() => {});
    return passwords[op](message);
  }})}});

async function openBrowser({find,press,see}) {
  if (!find('#panelHeader').length) await press('#actToggle');
  await see('#panelHeader');
  if (!find('#docNew .view-row').length) await press('#addPane');
  await press(['#docNew .view-row','Browser']);
  await see('.browser .address');
}
async function visit(stage, url, isShown = true) {
  await stage.type('.browser .address',url);
  await stage.key('Enter','.browser .address');
  if (!isShown) return;
  await paint(stage,url);
}
/** Puts the picture at the place of the page. isMarked: with the mark that the script in the page draws on a comment. */
async function paint(stage, url, isMarked) {
  await stage.see('.browser .site-stage[aria-busy=false]');
  const place = await stage.see('.browser .site-place'),root = place.getRootNode(),style = place.ownerDocument.createElement('style');
  place.dataset.page = url;
  style.textContent = `.site-place[data-page="${url}"] {background:#fff url("${picture(TITLES[url] ?? url,isMarked)}") top / 100% auto no-repeat !important}`;
  (root.head ?? root).append(style);
}
/** An empty tab of the browser. */
const empty = (name, given, open) => ({name,world:world(given),async open(stage) {
  // The errors of the database go to the console, and here that is right.
  if (given?.data?.fails) quiet(stage);
  await openBrowser(stage);
  await open?.(stage);
}});
/** A tab with an open page. */
const site = (name, url, given, open) => empty(name,given,async stage => {
  await visit(stage,url);
  await open?.(stage);
});
const menu = async ({press,see}) => {
  await press('.browser .page-menu');
  await see('.pop-row,.menu-row,[role=menuitem]');
};
const list = (name, kind, given, open) => empty(name,given,async stage => {
  await stage.key(kind === 'history' ? 'Control+h' : 'Control+Shift+o','.browser .address');
  await stage.see('.visits');
  await open?.(stage);
});
const typed = (name, text, given, open) => empty(name,given,async stage => {
  await stage.type('.browser .address',text);
  await stage.see('.address-list [role=option]');
  await open?.(stage);
});
const many = count => Array.from({length:count},(_, at) => [at * 37,`https://lanterns.example/lamps/${at + 1}`,`Lamp number ${at + 1}`]);
const FULL = 'The disk is full';

// The passwords.
const ACCOUNTS = [{id:1,origin:'https://lanterns.example',username:'ada@example.com'},{id:2,origin:'https://lanterns.example',username:'ada.work@example.com'},
  {id:3,origin:'https://wiki.example.net:8443',username:''},{id:4,origin:'https://a-very-long-name-of-a-site-with-many-parts.accounts.example.org',username:'a.very.long.name.of.a.person.with.many.names@example.org'}];
const FILE = {offer:4,file:'Passwords of the browser.csv',duplicates:2,withoutAddress:1,withoutPassword:1,unreadable:1,
  logins:[...ACCOUNTS.map(({origin,username}, at) => ({origin,username,replaces:at === 1})),{origin:'https://status.example.org',username:'ada',replaces:false}]};
const accounts = rows => () => ({origin:'https://lanterns.example',document:1,accounts:rows});
const key = (name, passwords, open) => site('Password: ' + name,SHOP,{passwords:{list:() => ACCOUNTS,...passwords}},async stage => {
  await menu(stage);
  await stage.press(['[role=menuitem],.pop-row,.menu-row','Fill in a saved password…']);
  await open?.(stage);
});
const filled = (name, result, says) => key(name,{accounts:accounts(ACCOUNTS.slice(0,2)),fill:() => result},async ({press,see}) => {
  await press(['.pop-row,[role=menuitem]','ada@example.com']);
  await see(['div',says]);
});
const settings = (name, passwords, open) => ({name:'Saved passwords: ' + name,world:{host:hostWith(),...world({passwords:{list:() => ACCOUNTS,choose:() => FILE,cancel:() => null,...passwords}})},async open(stage) {
  await openPage(stage,'Passwords');
  await open?.(stage);
}});
const choose = async ({press,see}) => {
  await press('.passwords [data-do=choose]');
  await see('.password-review li');
};

const THREAD = '.browser .review-thread';
const text = () => ({place:{text:'Light for small rooms'},quote:'Light for small rooms',scope:'Lantern Goods',rects:[WORDS]});
const lamp = {place:{element:true,css:['main > .lamp:first-child']},quote:'Harbor lamp',scope:'Lantern Goods',rects:[BUTTON]};
/** A page where the user marks something. */
const marked = (name, chosen, open, given) => site('Comment: ' + name,SHOP,given,async stage => {
  await stage.see('.browser .inspect:enabled');
  if (chosen) {
    SITE.choose(chosen);
    await stage.see(THREAD);
  }
  await open?.(stage);
});
const write = words => async ({press,type}) => {
  await press(THREAD + ' [data-act="comment"]');
  await type(THREAD + ' textarea',words);
};
const keep = words => async stage => {
  await write(words)(stage);
  await stage.key('Enter',THREAD + ' textarea');
  await stage.gone(THREAD);
  await paint(stage,SHOP,true);
};

module.exports = {place:'Browser',states:[
  empty('Empty tab without bookmarks',{data:{saved:[]}}),
  empty('Empty tab with bookmarks',undefined,({see}) => see('.bookmark-rows .view-row')),
  empty('Empty tab with many bookmarks',{data:{saved:many(60).map(([,...row]) => row)}},({see}) => see('.bookmark-rows .view-row')),
  empty('App without a database',{start:{databases:false}}),
  typed('Suggestions for the typed text','lam'),
  typed('Suggestions complete the address','lant'),
  typed('Suggestion is selected','lam',undefined,async ({until,find,key}) => {
    await until(() => find('.address-list [role=option]').length > 2,'the visited pages');
    await key('ArrowDown','.browser .address');
    await key('ArrowDown','.browser .address');
  }),
  typed('Suggestion was not removed','lam',{data:{fails:{'DELETE FROM visits WHERE page':FULL}}},async ({until,find,key,hold}) => {
    await until(() => find('.address-list [role=option]').length > 2,'the visited pages');
    await key('ArrowDown','.browser .address');
    await key('ArrowDown','.browser .address');
    await key('Shift+Delete','.browser .address');
    await hold(['.toast,#toast','The page was not removed: ' + FULL]);
  }),
  typed('Suggestions have only the search','how to repair a lamp',{data:{visits:[],saved:[]}}),
  empty('Page loads',{answer:() => null},stage => visit(stage,SHOP,false)),
  site('Page is open',DOCS),
  site('Page is not a bookmark yet',SHOP,{data:{saved:[]}},({see}) => see(['.browser .bookmark','Bookmark this page'])),
  site('Page is a bookmark',SHOP,undefined,({see}) => see(['.browser .bookmark','Remove the bookmark'])),
  site('Bookmark was not saved',SHOP,{data:{saved:[],fails:{'INSERT OR IGNORE INTO bookmarks':FULL}}},async ({press,see}) => {
    await press('.browser .bookmark');
    await see(['div','The bookmark was not saved: ' + FULL]);
  }),
  site('Page with a very long title and address','https://wiki.example.net/' + 'a-long-part-of-the-address/'.repeat(5),{answer:() => ({title:LONG})}),
  empty('Page did not load',{answer:() => ({failed:true})},async stage => {
    await visit(stage,'https://gone.example/',false);
    await stage.see('.browser .site-stage[aria-busy=false]');
  }),
  empty('Menu of an empty tab',undefined,menu),
  site('Menu of a page',SHOP,{passwords:{list:() => ACCOUNTS}},menu),
  site('Menu of a page without HTTPS',LOCAL,{passwords:{list:() => ACCOUNTS}},menu),
  marked('text is selected',text()),
  marked('is written',text(),write('Say how small')),
  marked('is on the page',text(),keep('Say how small')),
  marked('list of the page',text(),async stage => {
    await keep('Say how small')(stage);
    await stage.press('.browser .review-count');
    await stage.see('.browser .review-list .jump-note');
  }),
  marked('element is being chosen',undefined,({press}) => press('.browser .inspect')),
  marked('element is chosen',lamp,write('Show the price')),
  marked('pen is on',undefined,({press}) => press('.browser [data-tool=pen]')),
  site('Comment: page takes none',DOCS,{answer:() => ({isSilent:true})}),
  empty('Several tabs of the browser',undefined,async stage => {
    await visit(stage,SHOP);
    for (const url of [DOCS,LOCAL]) {
      await stage.press('#addPane');
      await stage.press(['#docNew .view-row','Browser']);
      await stage.until(() => stage.find('.browser .address')[0]?.value === '','the new tab');
      await visit(stage,url);
    }
  }),
  {name:'Link of an answer is open',world:({said}) => ({...world(),talks:{retry:[said(5,true,'Where is the guide?'),said(4,false,`Read [the guide](${DOCS}) first.`)]}}),async open(stage) {
    await stage.press(['#chat a','the guide']);
    await paint(stage,DOCS);
  }},
  list('History','history',undefined,({see}) => see('.visits [data-visit]')),
  list('History has more visits than fit','history',{data:{visits:many(250)}},({see}) => see('.visits [data-visit]')),
  list('History is empty','history',{data:{visits:[]}},({see}) => see(['.visits','No visited pages yet.'])),
  list('History search','history',undefined,async ({type,see}) => {
    await see('.visits [data-visit]');
    await type('.visits input','lamp');
  }),
  list('History search finds nothing','history',undefined,async ({type,see}) => {
    await see('.visits [data-visit]');
    await type('.visits input','submarine');
    await see(['.visits','No visited page matches.']);
  }),
  list('History loads','history',{data:{isSlow:true}}),
  list('History did not open','history',{data:{fails:{'SELECT visits.id':'The database is locked'}}},({see}) => see(['.visits','Try again'])),
  list('History: question before all visits go','history',undefined,async ({press,see}) => {
    await see('.visits [data-visit]');
    await press('.visits [data-do=clear]');
    await see(['.pop-row,[role=menuitem]','Clear all']);
  }),
  list('History: visit was not removed','history',{data:{fails:{'DELETE FROM visits WHERE id':FULL}}},async ({press,see,hold}) => {
    await see('.visits [data-visit]');
    await press('.visits .visit-remove');
    await hold(['.toast,#toast','The history did not change: ' + FULL]);
  }),
  list('Bookmarks','bookmarks',undefined,({see}) => see('.visits [data-visit]')),
  list('Bookmarks are empty','bookmarks',{data:{saved:[]}},({see}) => see(['.visits','No bookmarks yet.'])),
  list('Bookmarks search finds nothing','bookmarks',undefined,async ({type,see}) => {
    await see('.visits [data-visit]');
    await type('.visits input','submarine');
    await see(['.visits','No bookmark matches.']);
  }),
  list('Bookmarks did not open','bookmarks',{data:{fails:{'SELECT id, url, title FROM bookmarks WHERE id < ? AND 1':'The database is locked'}}},({see}) => see(['.visits','Try again'])),
  key('choice of the account',{accounts:accounts(ACCOUNTS.slice(0,2))},({see}) => see(['.pop-row,[role=menuitem]','ada.work@example.com'])),
  key('no account for this site',{accounts:accounts([])},({see}) => see(['div','No saved accounts for'])),
  key('app did not answer',{accounts() {throw new Error('The passwords cannot be read.')}},({hold}) => hold(['.toast,#toast','The passwords cannot be read.'])),
  key('page changed meanwhile',{accounts:() => ({origin:null})},({see}) => see(['div','The page changed'])),
  filled('page has no sign-in form','none','This page shows no sign-in form.'),
  filled('only the username is filled in','username','The username is filled in.'),
  settings('some accounts',{},({see}) => see('.password-saved li')),
  settings('no accounts',{list:() => []},({see}) => see(['.password-saved','No accounts yet.'])),
  settings('many accounts',{list:() => Array.from({length:40},(_, at) => ({id:at,origin:`https://site-${at + 1}.example`,username:'ada'}))},({see}) => see('.password-saved li')),
  settings('list loads',{list:null}),
  settings('list did not open',{list() {throw new Error('Windows did not decrypt the passwords.')}},({see}) => see(['.settings-error','Windows did not decrypt'])),
  settings('file dialog is open',{choose:null},({press}) => press('.passwords [data-do=choose]')),
  settings('look at the file before the import',{},choose),
  settings('some accounts of the file are chosen',{},async stage => {
    await choose(stage);
    for (const at of [0,3]) await stage.press(`.password-review [data-login="${at}"]`);
  }),
  settings('import runs',{import:null},async stage => {
    await choose(stage);
    await stage.press('.passwords [data-do=import]');
  }),
  settings('import did not work',{import() {throw new Error(FULL)}},async stage => {
    await choose(stage);
    await stage.press('.passwords [data-do=import]');
    await stage.see(['.settings-error',FULL]);
  }),
  settings('accounts are imported',{import:() => ACCOUNTS},async stage => {
    await choose(stage);
    await stage.press('.passwords [data-do=import]');
    await stage.see(['.passwords','5 imported']);
  }),
  settings('file has nothing to import',{choose:() => ({...FILE,logins:[]})},async ({press,see}) => {
    await press('.passwords [data-do=choose]');
    await see(['.passwords','0 imported']);
  }),
  settings('question before an account is removed',{},async ({press,see}) => {
    await press('.password-saved [data-remove]');
    await see(['.pop-row,[role=menuitem]','Remove the saved password']);
  })
]};
module.exports.parts = {openBrowser};
