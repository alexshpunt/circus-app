const find = (place, name) => require('catalog/' + place).states.find(state => state.name === name);
const {menu,choose} = require('sidebar');
const PHONE = {phone:true,width:393};
const phone = (name, open) => ({name,...PHONE,open});
const LIST = ['button','Back to the chats'],WORK = ['button','Work of this chat'];
const busyList = (name, open) => ({...find('chat-list','Menu of a chat'),...PHONE,name,async open(stage) {
  await stage.press(LIST);
  await open(stage);
}});

module.exports = {place:'Phone',states:[
  {...find('chat','Conversation'),...PHONE},
  {...find('chat','New chat'),...PHONE},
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
  phone('Choice of the model',({press}) => press('#modelChip')),
  phone('Name and icon of the chat',({press}) => press('#paneTitle')),
  phone('Settings of the chat',({press}) => press('#chatOptions')),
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
  })
]};
