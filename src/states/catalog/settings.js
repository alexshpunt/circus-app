const {chat,project,newChat} = require('world');
const AGENTS = ['claude','codex','pi','opencode'].map(id => ({id,program:null,version:null,command:`curl -fsSL https://example.com/${id}.sh | sh`}));
/** What the host found: these agents are on the computer. */
const installed = (ids = ['claude','codex','pi'], more = {}) => ({list:AGENTS.map(agent => ids.includes(agent.id) ? {...agent,program:'/home/ada/bin/' + agent.id,version:'1.2.3',...more[agent.id]} : agent)});
const small = model => ({model,effort:'low',prompt:null});
const SETTINGS = {summaries:{enabled:true,prompt:null,part_size:10,agents:{pi:small('openai/gpt-6.3'),claude:small('sonnet')}},extensions_off:[],provider_limits:true,codemode_agents:['claude'],agents_read:'all',agent_options:{},
  profiles:[]};
const OLD = {summaries:{enabled:false,prompt:null,agents:{}},extensions_off:[]};
const PROMPT = 'Write one short line about the finished work below, as the heading of its steps.\nSay what came out of it, not how it was done.';
const hostWith = more => ({installs:installed(),keptSettings:SETTINGS,told:{defaultPrompt:PROMPT},...more});

/** Opens a page of the settings. */
async function openPage({key,press,see,pause}, name) {
  // The keys go to the chat once the window has it.
  await see('#composer .ProseMirror,#input');
  await pause(200);
  await key('Control+,');
  await press(['#sections button',name]);
  await see(['.settings-page h2',name]);
}
/** A state of one page. host: what differs from the usual host. */
const page = (section, name, open, host, world) => ({name:section + ': ' + name,world:usual => ({host:hostWith(host),...(typeof world === 'function' ? world(usual) : world)}),async open(stage) {
  await openPage(stage,section);
  await open?.(stage);
}});
const sees = (...places) => async ({see}) => {
  for (const place of places) await see(place);
};
// A shop with a project inside, one that is closed and one with a long name.
const KEPT = [project('Shop',[chat('budget','Budget'),project('Website',[chat('fonts','Fonts')],{path:'/home/ada/shop/website'})],{path:'/home/ada/shop'}),
  project('Bakery',[],{path:'/home/ada/bakery',parked:true,closed:true,appearance:{icon:'Home',color:'Amber'}}),
  project('The third attempt at a catalogue of all the lamps that we ever sold',[],{path:'/home/ada/work/clients/lamps/catalogue-of-all-lamps-2026/third-attempt'})];
const projects = (name, open, projectAnswer, list = KEPT) => page('Projects',name,open,{projectAnswer},() => ({list:[newChat(),chat('retry','Payment retries'),...list]}));
const askToDelete = async ({press,see}) => {
  await press(['.settings-page li:nth-child(3) button','Delete Bakery']);
  await see(['dialog[open] h2','Delete Bakery']);
};
const old = section => page(section,'Circus Core is too old',sees(['.settings-page','newer Circus Core']),{keptSettings:OLD});
/** A file returned by the system picker. */
const themeFile = (name,content,result) => page('Themes',name,async ({see}) => {
  const box = await see('.theme-preview'),file = box.parentNode.querySelector('[type=file]');
  const view = file.ownerDocument.defaultView,data = new view.DataTransfer();
  data.items.add(new view.File([content],'sample.json',{type:'application/json'}));
  file.files = data.files;
  file.dispatchEvent(new view.Event('change'));
  await see(result);
});
const FULL = 'The disk is full';
const withCodemode = codemode => ({agents}) => ({agents:agents().map(agent => ({...agent,codemode}))});

// The closed chats of the host.
const closedChat = (session, title, day, more) => ({agent:'pi',session,title,time:`2026-01-${day}T10:00:00Z`,folder:'/home/ada/shop',owner:null,...more});
const PLAN = closedChat('plan','Harbor plan','09');
const CLOSED = [PLAN,closedChat('lamp','A very long name of a chat about the lamps, the shelves and the new sign over the door of the shop in the old town','08',{agent:'claude'}),
  ...Array.from({length:22},(_, at) => closedChat('helper' + at,'Helper ' + (at + 1),'02',{owner:{agent:'pi',session:'retry'}}))];
/** forks: of Harbor plan. erase: what the host answers to the deletion of a history. */
const historyHost = ({chats = CLOSED,forks = [],clearing = false,erase,isOld} = {}) => ({closedChats:chats,answerList({method,path}) {
  const place = path.split('?')[0];
  if (!place.startsWith('/chats/')) return;
  if (isOld) return {status:404,body:{error:'Not found'}};
  if (place === '/chats/closed/sizes') return {status:200,body:chats.map(({agent,session}, at) => ({agent,session,bytes:5_000_000 / (at + 1)}))};
  if (place === '/chats/forks') return {status:200,body:forks};
  if (method === 'GET' && place === '/chats/deleted') return {status:200,body:{clearing}};
  if (place === '/chats/deleted') return erase?.() ?? {status:200,body:null};
}});
const history = (name, host = {}, open) => page('History',name,async stage => {
  await stage.see(['.settings-history','Deleted chats']);
  if ((host.chats ?? CLOSED).length) await stage.see(['[data-chat]','Harbor plan']);
  await open?.(stage);
},historyHost(host));
const askToErase = async ({press,see}) => {
  await press(['.settings-history button','Delete the history of Harbor plan']);
  await see('.settings-history dialog[open]');
};
const erase = last => async stage => {
  await askToErase(stage);
  await stage.press('.settings-history dialog [value=delete]');
  await stage.see(last);
};
const fork = (session, title, closed) => ({agent:'pi',session,title,closed});

const exportPage = (name, folder = {path:'C:\\Users\\ada\\Downloads',chosen:false}, open) => page('Export',name,async stage => {
  await stage.see(['.settings-page .export-path',folder.path]);
  await open?.(stage);
},{},{start:{exportFolder:true},services:{exportFolder({op}) {
  if (op === 'choose') throw new Error('The folder dialog did not open');
  return folder;
}}});

const notifications = (name, start, open) => page('Notifications',name,async stage => {
  await stage.see(['.settings-page','Play a sound']);
  await open?.(stage);
},{},{start});

const terminals = (name, open) => page('Terminals',name,async stage => {
  await stage.see('.term-sample');
  await open?.(stage);
});

module.exports = {place:'Settings',states:[
  {name:'Agent host does not answer yet',world:{talks:{},host:{isSilentHost:true}},async open({key,press,see,pause,hold}) {
    // The keys work only after the chat has its tab.
    await see(['[role=tab]','Payment retries']);
    await pause(300);
    await key('Control+,');
    await press(['#sections button','Work summaries']);
    await hold(['.toast,#toast','The settings come from the agent host']);
  }},
  {name:'Group of the sections is folded',world:{host:hostWith()},async open(stage) {
    await openPage(stage,'Questions');
    await stage.press(['#sections .group button','Chat']);
  }},
  {name:'Sections without the sidebar',world:{host:hostWith()},async open(stage) {
    await openPage(stage,'Questions');
    await stage.key('Control+Alt+b');
    await stage.see(['.settings-body nav button','Questions']);
  }},
  page('Work summaries','on'),
  page('Work summaries','off',undefined,{keptSettings:{...SETTINGS,summaries:{...SETTINGS.summaries,enabled:false}}}),
  page('Work summaries','own prompts for all and for one agent',async ({see}) => (await see(['.settings-agents button','Use the common prompt'])).closest('li').nextElementSibling.scrollIntoView({block:'end'}),
    {keptSettings:{...SETTINGS,summaries:{...SETTINGS.summaries,prompt:'One line, please.',agents:{...SETTINGS.summaries.agents,pi:{...small('openai/gpt-6.3'),prompt:'Only the result.'}}}}}),
  page('Work summaries','size of the parts from an earlier version',sees(['.settings-page','Every 35 calls']),{keptSettings:{...SETTINGS,summaries:{...SETTINGS.summaries,part_size:35}}}),
  page('Work summaries','Circus Core has no parts',undefined,{keptSettings:OLD}),
  page('Work summaries','choice of the model',({press}) => press('.settings-agents [data-do=model]')),
  page('Work summaries','choice of the level',({press}) => press('.settings-agents [data-do=level]')),
  page('Work summaries','agent starts to tell its models',async ({press,see}) => {
    await press('.settings-agents [data-do=model]');
    await see(['.settings-agents button','Loading…']);
  },{silent:{'session/new':true}},({agents}) => ({agents:agents().map(agent => ({...agent,options:[]}))})),
  page('Work summaries','agent does not start to tell its models',async ({press,see}) => {
    await press('.settings-agents [data-do=model]');
    await see(['div','spawn pi ENOENT']);
  },{startFails:'spawn pi ENOENT'},({agents}) => ({agents:agents().map(agent => ({...agent,options:[]}))})),
  page('Work summaries','change was not saved',async ({press,see}) => {
    await press(['.settings-page label','Without a summary']);
    await see(['div','The settings were not saved: ' + FULL]);
  },{settingsFail:FULL}),
  page('Tools','one agent works with scripts',undefined,undefined,withCodemode(true)),
  page('Tools','all agents work with scripts',undefined,{keptSettings:{...SETTINGS,codemode_agents:['pi','claude','codex']}},withCodemode(true)),
  page('Tools','no agent works with scripts',undefined,{keptSettings:{...SETTINGS,codemode_agents:[]}},withCodemode(true)),
  page('Tools','no agent on this machine can do it',sees(['.settings-page','They need Linux or WSL']),undefined,withCodemode(false)),
  old('Tools'),
  page('Tools','change was not saved',async ({press,see}) => {
    await press('.settings-codemode input');
    await see(['div','The settings were not saved: ' + FULL]);
  },{settingsFail:FULL},withCodemode(true)),
  history('deleted chats and many helpers'),
  history('all deleted chats are shown',{},async ({press,see}) => {
    await press(['.settings-history button','Show more']);
    await see(['[data-chat]','Helper 22']);
  }),
  history('no deleted chats',{chats:[]},sees(['.settings-history','No deleted chats'])),
  history('choice of what agents can read',{chats:[]},({press}) => press('.settings-history [data-pick]')),
  page('History','agents read only their own chat',undefined,{...historyHost({chats:[PLAN]}),keptSettings:{...SETTINGS,agents_read:'own'}}),
  page('History','agents read the chats of their project',undefined,{...historyHost({chats:[PLAN]}),keptSettings:{...SETTINGS,agents_read:'project'}}),
  page('History','a project is private',sees(['.settings-history','Private now: Shop']),historyHost({chats:[PLAN]}),({list}) => ({list:list().map(item => item.name === 'Shop' ? {...item,private:true} : item)})),
  page('History','Circus Core is too old',sees(['.settings-history','newer Circus Core']),{...historyHost({chats:[PLAN],isOld:true}),keptSettings:OLD}),
  history('deleted history is removed from the disk',{clearing:true},sees(['.settings-history','still removes the rest'])),
  page('History','change was not saved',async ({press,hold}) => {
    await press('.settings-history [data-pick]');
    await press(['.pop-row','Only its own chat']);
    await hold(['.toast,#toast','The settings were not saved: ' + FULL]);
  },{...historyHost({chats:[]}),settingsFail:FULL}),
  history('one fork needs the history',{forks:[fork('second','Second plan',true)]},askToErase),
  history('question before a history is deleted',{},askToErase),
  history('forks need the history',{forks:[fork('second','Second plan',true),fork('retry','Payment retries',false)]},askToErase),
  history('history is deleted now',{erase:() => new Promise(() => {})},erase(['.settings-history dialog button','Deleting…'])),
  history('history was not deleted',{erase:() => ({status:500,body:{error:FULL}})},erase(['.settings-history dialog','The history was not deleted: ' + FULL])),
  history('forks changed before the deletion',{erase:() => ({status:409,body:{error:'Other forks'}})},erase(['.settings-history dialog','The forks of this chat changed'])),
  history('history is deleted',{},erase(['div','Deleted the history of Harbor plan'])),
  history('chat is restored',{},async ({press,see}) => {
    await press(['.settings-history button','Restore Harbor plan to the sidebar']);
    await see(['div','Restored Harbor plan']);
  }),
  page('Limits','Pi and OpenCode can ask the provider'),
  page('Limits','Pi does not ask',undefined,{keptSettings:{...SETTINGS,provider_limits:false}}),
  old('Limits'),
  page('Extensions','all are on'),
  page('Extensions','some are off',undefined,{keptSettings:{...SETTINGS,extensions_off:['annotations','emoji']}}),
  page('Extensions','change was not saved',async ({press,see}) => {
    await press('.settings-extensions input');
    await see(['div','The settings were not saved: ' + FULL]);
  },{settingsFail:FULL}),
  page('Questions','all are on'),
  page('Questions','one is off',({press}) => press('.settings-page [data-question=sleep]')),
  terminals('as Circus'),
  terminals('own font size',async ({type,key}) => {
    await type('.settings-page .term-size input','16');
    await key('Enter','.settings-page .term-size input');
  }),
  terminals('rows and letters with more space',async ({type,key}) => {
    for (const [name,value] of [['Line height','170'],['Letter width','125']]) {
      await type(['.settings-page input',name],value);
      await key('Enter',['.settings-page input',name]);
    }
  }),
  terminals('menu of the fonts',({press}) => press('.settings-page [data-pick=font]')),
  terminals('menu of the fonts by a key',({key}) => key('ArrowDown','.settings-page [data-pick=font]')),
  terminals('font is not on this computer',async ({press,type}) => {
    await press('.settings-page [data-pick=font]');
    await type('.pop-filter:focus','Lantern Mono');
  }),
  terminals('typing after Take over',({press}) => press(['.settings-page label','After Take over'])),
  page('Archive','keeps the closed chats'),
  page('Archive','is off',({press}) => press(['.settings-page label','Delete them at once'])),
  projects('none',undefined,undefined,[]),
  projects('open and closed ones',sees(['.settings-page li','Closed'])),
  projects('a closed project opens',async ({press,see}) => {await press(['.settings-page button','Open']);await see(['#toast','Opened'])}),
  projects('question before one is deleted',askToDelete,{tasks:12,records:3,instructions:1}),
  projects('question before an empty one is deleted',askToDelete),
  projects('one was not deleted',async stage => {
    await askToDelete(stage);
    await stage.press(['dialog[open] button','Delete project']);
    await stage.see(['dialog [role=alert]','the disk is full']);
  },{fails:'the disk is full.'}),
  page('Projects','second line'),
  page('Projects','name only',({press}) => press(['.settings-page label','Name only'])),
  page('Shortcuts','keys and clicks'),
  page('Shortcuts','the new key on the panel button',async ({press,key,see,hover}) => {
    await press('[data-shortcut=panel] button');
    await key('Control+Shift+j');
    await press('[data-shortcut] .mainbtn');
    await see(['[data-shortcut=panel] button','Ctrl+Shift+J']);
    // The shortcut belongs to the chat. It must not open the panel under Settings.
    await key('Control+Shift+j','#settings');
    await key('Escape','#settings');
    await key('Control+Shift+j','#input');
    await see('#closePane');
    await key('Control+Shift+j','#input');
    await key('Escape','#input');
    await hover('#actToggle');
    await see(['.tooltip','Open side panel (Ctrl+Shift+J)']);
  }),
  page('Shortcuts','the new key on the sidebar button',async ({press,key,see,hover}) => {
    await press('[data-shortcut=sidebar] button');
    await key('Control+Alt+z');
    await press('[data-shortcut] .mainbtn');
    await key('Escape','#settings');
    await see('#sidebarToggle[aria-keyshortcuts="Control+Alt+Z"]');
    await hover('#sidebarToggle');
    await see(['.tooltip','Ctrl+Alt+Z']);
  }),
  page('Shortcuts','a different click',async ({press,see}) => {
    await press('[data-shortcut=comment] button');
    await press('[data-shortcut=comment] input',{ctrlKey:true,shiftKey:true});
    await see('[data-shortcut] .mainbtn:enabled');
  }),
  page('Shortcuts','Windows key and click',async ({press,see}) => {
    await press('[data-shortcut=comment] button');
    await press('[data-shortcut=comment] input',{metaKey:true});
    await see(['[data-shortcut] [role=alert]','Windows']);
  }),
  ...[
    ['a shortcut in use','panel','Control+f','Find in This Chat'],
    ['a Windows shortcut','panel','Alt+F4','Windows'],
    ['a text editing shortcut','panel','Control+c','Text editing'],
    ['a letter without a modifier','panel','j','Use Ctrl'],
    ['a key instead of a click','comment','Control+g','click the field']
  ].map(([name,id,keys,reason]) => page('Shortcuts',name,async ({press,key,see}) => {
    await press('[data-shortcut='+id+'] button');
    await key(keys);
    await see(['[data-shortcut] [role=alert]',reason]);
  })),
  page('Themes','the current theme'),
  page('Themes','the sets of icons',({press}) => press('[data-theme-pick=icons]')),
  page('Themes','line icons and the motion of the agents in Minimal',async ({press,see}) => {
    for (const [field,value] of [['style','Minimal'],['icons','Line'],['status','Motion']]) {
      await press('[data-theme-pick='+field+']');
      await press(['.pop-row',value]);
    }
    await see('.theme-preview[data-icons=Line][data-status=Motion]');
  }),
  ...['Nerd Fonts','Unicode','Pixel'].map(set => page('Themes','the icons '+set,async ({press,see}) => {
    await press('[data-theme-pick=icons]');
    await press(['.pop-row',set]);
    await see('.theme-preview[data-glyphs='+set.split(' ')[0]+']');
  })),
  page('Themes','the icons of the style again',async ({press,see}) => {
    for (const set of ['Pixel','As the style']) {
      await press('[data-theme-pick=icons]');
      await press(['.pop-row',set]);
    }
    await see('.theme-preview[data-icons]:not([data-glyphs])');
  }),
  page('Themes','Terminal on an old monitor',async ({press,see}) => {
    for (const [field,value] of [['style','Terminal'],['mode','Dark'],['screen','Old monitor']]) {
      await press('[data-theme-pick='+field+']');
      await press(['.pop-row',value]);
    }
    await see('.theme-preview[data-style=Terminal][data-screen=CRT]');
  }),
  page('Themes','the palettes',({press}) => press('[data-theme-pick=palette]')),
  page('Themes','the palettes of the terminals',({press}) => press('[data-theme-pick=terminals]')),
  page('Themes','no palette with this name',async ({press,type}) => {
    await press('[data-theme-pick=code]');
    await type('.pop-filter:focus','Lantern');
  }),
  ...['Solarized','Dracula'].map(palette => page('Themes',`preview of ${palette}, code and terminals of other palettes`,async ({press}) => {
    for (const [name,choice] of [['palette',palette],['code','Nord'],['terminals','Gruvbox'],['terminalMode','Dark'],...palette === 'Dracula' ? [['mode','Dark']] : []]) {
      await press(`[data-theme-pick=${name}]`);
      await press(['.pop-row',choice]);
    }
  })),
  {...page('Themes','terminals keep their colors from before the palettes',sees('[data-terminals="Dracula Dark"]')),
    stored:{'circus.terminals.look':{follows:false,always:'dark',dark:'dracula'}}},
  page('Themes','a dark preview',async ({press,see}) => {
    for (const [field,value] of [['style','Minimal'],['mode','Dark'],['palette','Mist']]) {
      await press('[data-theme-pick='+field+']');
      await press(['.pop-row',value]);
    }
    await press('.theme-accent label[title=Teal]');
    await see('.theme-accent input[value=Teal]:checked');
    await press('.theme-accent label[title="No color"]');
    await see('.theme-accent input[value=""]:checked');
  }),
  page('Themes','agent applies a file',async ({host,see}) => {
    host.addEntry('retry','settings-request',{id:'preset',action:'set',name:'theme.preset',value:'{"style":"Minimal","palette":"Sage"}'});
    await see('.theme-preview[data-style=Minimal][data-palette=Sage]');
  }),
  page('Themes','agent chooses dark Minimal for the chat',async ({host,see,key}) => {
    host.addEntry('retry','settings-request',{id:'style',action:'set',name:'theme.preset',value:'Minimal'});
    await see('.theme-preview[data-style=Minimal]');
    host.addEntry('retry','settings-request',{id:'mode',action:'set',name:'theme.mode',value:'Dark'});
    await see('.theme-preview[data-theme=ink]');
    await key('Escape');
    await see('[data-theme=ink] #chat .bubble');
  }),
  themeFile('only the corners and mascots','{"style":"Circus","radius":0,"mascots":"Minimal"}','.theme-preview .minimal-tent'),
  themeFile('not JSON','{',['.settings-error','Use a JSON theme file']),
  themeFile('missing base','{}',['.settings-error','Choose a base style']),
  themeFile('unknown option','{"style":"Circus","border":2}',['.settings-error','Unknown theme field']),
  themeFile('wrong palette','{"style":"Circus","palette":"Sea"}',['.settings-error','For palette']),
  themeFile('wrong accent','{"style":"Circus","accent":"red"}',['.settings-error','For accent']),
  themeFile('wrong corners','{"style":"Circus","radius":40}',['.settings-error','corner radius']),
  page('Themes','saved choices',async ({type,press,see}) => {
    await press('[data-theme-pick=style]');
    await press(['.pop-row','Minimal']);
    await type('#themeName','Harbor');
    await press('[data-theme-action=apply]');
    await press('[data-theme-action=previous]');
    await press('[data-theme-pick=saved]');
    await see(['.pop-row','Harbor']);
  }),
  page('Themes','name in use',async ({type,press,see}) => {
    await type('#themeName','Harbor');
    await press('[data-theme-action=apply]');
    await type('#themeName','Harbor');
    await press('[data-theme-action=apply]');
    await see(['.settings-error','That name is in use']);
  }),
  page('Themes','reserved name',async ({type,press,see}) => {
    await type('#themeName','Circus');
    await press('[data-theme-action=apply]');
    await see(['.settings-error','Use a new name']);
  }),
  page('Helpers','second line'),
  page('Helpers','stack of cards',({press}) => press(['.settings-page label','Stack of cards'])),
  notifications('on',{notifications:true,front:true}),
  notifications('sound is off',{notifications:true,front:true},({press}) => press('.settings-page [data-of=sound] input')),
  notifications('finished tasks are on',{notifications:true,front:true},({press}) => press('.settings-page [data-of=finished] input')),
  notifications('window in the browser',{}),
  exportPage('saves into Downloads'),
  exportPage('saves into a chosen folder',{path:'D:\\Exports of the shop',chosen:true}),
  exportPage('dialog for the folder did not open',undefined,async ({press,see}) => {
    await press(['.settings-page button','Choose another folder']);
    await see(['.settings-error','The folder dialog did not open']);
  })
]};
module.exports.parts = {AGENTS,installed,SETTINGS,OLD,hostWith,openPage,page,sees,KEPT,FULL};
