const find = (place, name) => require('catalog/' + place).states.find(state => state.name === name);
const {menu,choose} = require('sidebar');
const PHONE = {phone:true,width:393};
const phone = (name, open) => ({name,...PHONE,open});
const LIST = ['button','Back to the chats'],WORK = ['button','Work of this chat'];
const busyList = (name, open) => ({...find('chat-list','Menu of a chat'),...PHONE,name,async open(stage) {
  await stage.press(LIST);
  await open(stage);
}});
const PICTURE = find('message-extras','Attached picture is open');
const GRAPH = find('task-levels','the graph');
const pickWords = ({select}) => select('#chat .reply','Store the result of the payment');

const picture = (name, open) => ({...PICTURE,...PHONE,name,async open(stage) {
  await PICTURE.open(stage);
  await open(stage);
}});
/** Two fingers go from each other, and then one of them moves. */
async function pinch({see}, selector) {
  const element = await see(selector),{TouchEvent,Touch} = element.ownerDocument.defaultView;
  const at = (clientX, identifier = 0) => new Touch({identifier,target:element,clientX,clientY:400,screenX:clientX,screenY:400});
  const touch = (type, ...places) => element.dispatchEvent(new TouchEvent(type,
    {touches:places.map(at),changedTouches:[at(places[0] ?? 150)],bubbles:true,cancelable:true}));
  touch('touchstart',170,220);
  touch('touchmove',120,270);
  touch('touchend',120);
  touch('touchmove',150);
  touch('touchend');
}

module.exports = {place:'Phone',states:[
  {...find('chat','Conversation'),...PHONE},
  {...find('chat','New chat'),...PHONE},
  {...find('chat','Text with all kinds of Markdown'),...PHONE},
  {...find('changes','No changes'),...PHONE,name:'No changes in the work',async open(stage) {
    await stage.press(WORK);
    await stage.press(['button','Changes']);
    await stage.see(['#docChanges','no uncommitted changes']);
  }},
  phone('List of the chats',({press}) => press(LIST)),
  {...find('chat-list','Very long names'),...PHONE,name:'List with very long names',open:({press}) => press(LIST)},
  busyList('Menu of a chat in the list',stage => menu(stage,'Budget')),
  busyList('Menu of a project',stage => menu(stage,'Shop')),
  busyList('Color of a chat in the list',stage => choose(stage,'Budget','Change Color')),
  phone('What the search looks at',async ({press}) => {
    await press(LIST);
    await press('.find-options');
  }),
  phone('What the search in a chat looks at',async ({press}) => {
    await press('#findChat');
    await press('#chatFind .find-options');
  }),
  phone('New project',async ({press}) => {
    await press(LIST);
    await press(['button','New project']);
  }),
  phone('Menu of the plus',({press}) => press('#attach')),
  phone('Emoji from the menu of the plus',async ({press}) => {
    await press('#attach');
    await press(['.pop-row','Emoji and GIFs']);
  }),
  phone('Menu below an answer',({press}) => press('.acts.left [data-more]')),
  phone('Agent, model and level',({press}) => press('.phone-choice')),
  phone('Agent cannot change while it works',async ({host,press,see}) => {
    host.tell('retry',{sessionUpdate:'state_update',state:'running'});
    await press('.phone-choice');
    await see('.sheet-agents :disabled');
  }),
  {...find('usage','Models of several providers'),...PHONE,open:({press}) => press('.phone-choice')},
  {...find('usage','Search for a model'),...PHONE,async open({press,type}) {
    await press('.phone-choice');
    await type('.sheet-models input','luna');
  }},
  {...find('usage','Model is too small for the chat'),...PHONE,async open({host,press,see,type}) {
    host.tell('retry',{sessionUpdate:'usage_update',used:240_000,size:1_000_000});
    await see('#contextChip');
    await press('.phone-choice');
    await type('.sheet-models input','luna');
    await press(['.sheet-models .pop-row','gpt-6-luna']);
    await see(['.sheet-models button','Compact and switch']);
  }},
  {...find('usage','Reasoning with many levels'),...PHONE,open:({press}) => press('.phone-choice')},
  {...find('usage','Agent without models and levels'),...PHONE,open:({press}) => press('.phone-choice')},
  {...find('usage','Very long model below the message field'),...PHONE,open:undefined},
  {...find('chat','New chat'),...PHONE,name:'Folder and computer of a new chat',open:({press}) => press('.phone-choice.launcher')},
  phone('Name and icon of the chat',({press}) => press('#paneTitle')),
  phone('Settings of the chat',({press}) => press('#chatOptions')),
  phone('Selected words',async stage => {
    await pickWords(stage);
    await stage.see('.feedback-popup');
  }),
  phone('Selection is gone',async ({select,see,gone}) => {
    await pickWords({select});
    (await see('.feedback-popup')).ownerDocument.getSelection().removeAllRanges();
    await gone('.feedback-popup');
  }),
  phone('More reactions',async stage => {
    await pickWords(stage);
    await stage.press('[data-act=more]');
  }),
  phone('Comment on selected words',async stage => {
    await pickWords(stage);
    await stage.press('[data-act=comment]');
    await stage.type('.feedback-popup textarea','Which store?');
  }),
  phone('Comment stays after the back of the phone',async stage => {
    await pickWords(stage);
    await stage.press('[data-act=comment]');
    await stage.type('.feedback-popup textarea','Which store?');
    await stage.press('.phone-shade');
    await stage.see('.quote-tag');
  }),
  {...find('changes','One changed file'),...PHONE,name:'Selected words of a change',async open(stage) {
    await stage.press(WORK);
    await stage.press(['button','Changes']);
    await stage.select('#docChanges code','line');
    await stage.see('.feedback-popup');
  }},
  phone('Menu over a card',async ({press,see}) => {
    await press('#paneTitle');
    await press(['button','Custom']);
    await press('.color-format');
    await see('.color-formats.phone-sheet');
  }),
  phone('Export of an answer',async ({press,see}) => {
    await press('.acts.left [data-more]');
    await press(['.pop-row','Export Answer…']);
    await see('dialog[open]');
  }),
  phone('Work of a chat',({press}) => press(WORK)),
  phone('One view of the work',async ({press,see}) => {
    await press(WORK);
    await press(['button','Files']);
    await see('.phone-name');
  }),
  phone('Work again after a view',async ({press,see}) => {
    await press(WORK);
    await press(['button','Files']);
    await see('#docFiles');
    await press('#panelHeader .phone-back');
  }),
  phone('Open terminal in the work',async ({press,see}) => {
    await press(WORK);
    await press(['.view-row','Terminal']);
    await see('.term-pane');
    await press('#panelHeader .phone-back');
    await see('.open-row');
  }),
  phone('Open terminal goes away',async ({press,see,gone}) => {
    await press(WORK);
    await press(['.view-row','Terminal']);
    await see('.term-pane');
    await press('#panelHeader .phone-back');
    await press('.open-row .view-row');
    await see('.term-pane');
    await press('#panelHeader .phone-back');
    await gone('.phone-under');
    await press('.open-row .icon-button');
    await gone('.open-row');
  }),
  {...find('changes','Files without lines to compare'),...PHONE,name:'File tree of the changes',async open({press,see}) {
    await press(WORK);
    await press(['button','Changes']);
    await see('#docChanges .changed-file');
    await press('#docChanges .files-toggle');
    await see('.file-tree.phone-sheet');
  }},
  busyList('Settings',async ({press,see}) => {
    await press(['#foot button','Settings']);
    await see(['.section','Themes']);
  }),
  busyList('One page of the settings',async ({press,see}) => {
    await press(['#foot button','Settings']);
    await press(['.section .primary','Notifications']);
    await see('.settings-page');
  }),
  busyList('Settings again after a page',async ({press,see,pause}) => {
    await press(['#foot button','Settings']);
    await press(['.section .primary','Notifications']);
    await press('.page-back');
    await see(['.section','Themes']);
    await pause(300);
  }),
  busyList('Chats again after the settings',async ({press,see}) => {
    await press(['#foot button','Settings']);
    await press('.back');
    await see('#tree .primary');
  }),
  picture('Picture over the whole screen',({see}) => see('#imageViewer .photo-stage')),
  picture('Picture under two fingers',stage => pinch(stage,'#imageViewer .photo-stage')),
  picture('Comments on a picture',({press}) => press('.comment-picture')),
  picture('Box on an enlarged picture',async stage => {
    await stage.press('.comment-picture');
    await stage.press('#imageViewer [data-tool=box]');
    await pinch(stage,'#imageViewer .picture-page');
  }),
  {...GRAPH,...PHONE,name:'Graph of the tasks under two fingers',async open(stage) {
    await stage.press(WORK);
    await stage.press(['.view-row','Tasks']);
    await stage.gone('.phone-under');
    await stage.press('.tasks-view [data-key=view-graph]');
    await stage.pause(400);
    await pinch(stage,'.tasks-view .graph-view');
  }}
]};
