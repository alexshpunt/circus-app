const {withFiles,answerLinks,openView,addView,openLink} = require('side-panel');
const FILES = ['README.md','src/pay.js','prices.csv'];
/** A state of the panel with these views, each in a tab. */
const panel = (name, [first,...more], last, options) => ({name,world:withFiles({},options),async open(stage) {
  await openView(stage,first);
  for (const view of more) await addView(stage,view);
  await last?.(stage);
}});
const tab = name => ['.pane-tab',name];
/** Moves the tab over a place of the panel. */
async function moveTab({find,see,page,pause}, name, [x,y], isHeld) {
  await see(tab(name));
  const element = find(tab(name))[0],{left,top,height} = element.getBoundingClientRect(),area = (await see('.panel-tiles')).getBoundingClientRect();
  const own = element.ownerDocument,at = {clientX:left + 14,clientY:top + height / 2};
  const say = (type, to) => (own.elementFromPoint(at.clientX,at.clientY)?.closest('.pane-tab,.panel-tiles') && type === 'pointerdown' ? own.elementFromPoint(at.clientX,at.clientY) : element)
    .dispatchEvent(new own.defaultView.PointerEvent(type,{bubbles:true,cancelable:true,pointerId:1,pointerType:'mouse',isPrimary:true,button:type === 'pointermove' ? -1 : 0,buttons:to ? 1 : 0,...at}));
  say('pointerdown',true);
  for (const part of [.3,.9,1]) {
    Object.assign(at,{clientX:left + 14 + (area.left + area.width * x - left - 14) * part,clientY:top + 10 + (area.top + area.height * y - top - 10) * part});
    say('pointermove',true);
    await pause(60);
  }
  if (!isHeld) say('pointerup');
}
async function search({press,type,see,gone}, words) {
  await press(['#panelHeader button','Search this panel']);
  await type('.panel-search input',words);
  await see('.panel-search-list');
  await gone(['.panel-search','Searching…']);
}
const steps = async ({work,step,write,rest,see}) => {
  work('retry');
  step('retry',{toolCallId:'c1',title:'Read src/pay.js',name:'read',kind:'read',rawInput:{path:'src/pay.js'}});
  step('retry',{toolCallId:'c2',title:'npm test',name:'bash',kind:'execute',rawInput:{command:'npm test'},rawOutput:{output:'12 tests passed'}});
  write('retry','All tests pass.');
  rest('retry');
  await see(['#chat','All tests pass.']);
};
const dialog = async stage => {
  await stage.press('#chatOptions');
  await stage.press(['.chat-options button','Export…']);
  await stage.see('#dialog');
};

module.exports = {place:'Side panel',states:[
  {name:'New tab',open:async ({press,see}) => {
    await press(['button','Open side panel']);
    await see('#docNew .view-row');
  }},
  panel('New tab next to others',['Files','Changes'],({press}) => press(['#panelHeader button','New tab'])),
  panel('Many tabs do not fit',['Files','Changes','History','Resources','Tasks','Memory']),
  panel('Menu of a tab',['Files','Changes','History'],async ({pressRight,see}) => {
    await pressRight(tab('Changes'));
    await see('.tab-menu');
  }),
  panel('Pointer over a tab',['Files','Changes'],({hover}) => hover(tab('Files'))),
  panel('Panel takes the place of the chat',['Files'],({press}) => press('#expandPanel')),
  panel('Panel has its least width',['Files','Changes'],async ({key}) => {await key('End','#divider')}),
  panel('Panel has its greatest width',['Files','Changes'],async ({key}) => {await key('Home','#divider')}),
  panel('Edge of the panel is dragged',['Files'],({drag}) => drag('#divider',[[.5,.5],[-20,.5],[-60,.5]],true)),
  panel('Two views one above the other',['Files','Changes'],async stage => {
    await moveTab(stage,'Changes',[.5,.9]);
    await stage.see('.panel-tiles .sash');
  }),
  panel('Two views side by side',['Files','Changes'],async stage => {
    await stage.press(['button','Hide sidebar']);
    await stage.key('Home','#divider');
    await stage.pause(400);
    await moveTab(stage,'Changes',[.96,.5]);
    await stage.see('.panel-tiles .sash');
  }),
  panel('Three views in tiles over the whole window',['Files','Changes','History'],async stage => {
    await stage.press('#expandPanel');
    await moveTab(stage,'Changes',[.5,.9]);
    await moveTab(stage,'History',[.96,.3]);
  }),
  panel('Tab is dragged to split the panel',['Files','Changes'],async stage => {
    await moveTab(stage,'Changes',[.5,.9],true);
    await stage.see('.drop-preview');
  }),
  panel('Draft stands in the panel',['Files'],async ({type,key,press,see}) => {
    await type('#input','Look at the payment and tell me why it charges twice.');
    await key('Control+Shift+P');
    await press(['.pop-row','Move Draft to Side Panel']);
    await see(tab('Draft'));
  }),
  panel('History of a chat without steps',['History']),
  {name:'History with steps',async open(stage) {
    await steps(stage);
    await openView(stage,'History');
    await stage.see('#activity');
  }},
  {name:'History with open steps',async open(stage) {
    await steps(stage);
    await openView(stage,'History');
    await stage.key('Control+Shift+P');
    await stage.press(['.pop-row','Expand All Steps']);
  }},
  panel('Search is empty',['Files'],({press}) => press(['#panelHeader button','Search this panel'])),
  {name:'Search finds words in several views',world:withFiles({},answerLinks(FILES)),async open(stage) {
    await openLink(stage,'src/pay.js');
    await stage.see('#docFiles .code-row');
    await addView(stage,'History');
    await search(stage,'pay');
    await stage.see('.panel-search .view-row');
  }},
  {name:'Search marks the words in a file',world:withFiles({},answerLinks(FILES)),async open(stage) {
    await openLink(stage,'src/pay.js');
    await stage.see('#docFiles .code-row');
    await search(stage,'order');
    await stage.press('.panel-search .view-row');
    await stage.see('.panel-find .count');
    await stage.key('Shift+F3','.panel-find input');
    await stage.key('Enter','.panel-find input');
  }},
  {name:'Search bar finds nothing',world:withFiles({},answerLinks(FILES)),async open(stage) {
    await openLink(stage,'src/pay.js');
    await stage.see('#docFiles .code-row');
    await search(stage,'order');
    await stage.press('.panel-search .view-row');
    await stage.type('.panel-find input','zebra');
    await stage.see(['.panel-find','Nothing found']);
  }},
  panel('Search of the panel finds nothing',['Files'],async stage => {
    await search(stage,'zebra');
    await stage.see(['.panel-search','Nothing in this panel.']);
  }),
  {name:'Export of a chat',open:dialog},
  {name:'Resources: nothing yet',world:{talks:{retry:[{from_user:true,text:'Hi',time:new Date().toISOString()},{from_user:false,text:'Hello.',time:new Date().toISOString()}]}},open:stage => openView(stage,'Resources')},
  {name:'Resources of all kinds',world:world => withFiles({},{talks:{retry:[world.said(5,true,'Show me the shop.'),world.said(4,false,
    'The logo:\n\n![Logo](logo.svg)\n\n![The payment](src/pay.js:4-6)\n\nSee [the readme](README.md), [the prices](prices.csv) and [the guide](https://www.example.org/guide).\n\n```question\nWhich color?\n- Brown | warm (recommended)\n- Blue\n```')]}})(),async open(stage) {
    await openView(stage,'Resources');
    await stage.see(['.ask-list','logo.svg']);
  }}
]};
