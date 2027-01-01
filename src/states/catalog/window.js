const find = (place, name) => require('catalog/' + place).states.find(state => state.name === name);
/** A state of another place in a narrow window. */
const narrow = (place, name, width = 420) => ({...find(place,name),name:'Narrow: ' + name.toLowerCase(),width});
const zoomed = (name, presses, keys) => ({name,async open({key,see}) {
  for (let count = 0; count < presses; count++) await key(keys,'#input');
  await see('#zoomPanel');
}});
const tooltip = (name, place) => ({name:'Tooltip: ' + name,async open({hover,see}) {
  await hover(place);
  await see('.tooltip');
}});
const lost = (name, reason, more = {}) => ({name,world:kit => ({...more.world?.(kit),host:{hostFails:reason}}),open:({see}) => see(['div',reason.slice(0,40)])});

module.exports = {place:'Window',states:[
  narrow('chat','Conversation'),
  narrow('chat','New chat'),
  narrow('chat','Text with all kinds of Markdown'),
  narrow('chat','Files in the answer: picture, code, table, page, Markdown'),
  narrow('chat','Very long message of the user'),
  narrow('chat','Selected text, with the comment bar'),
  narrow('chat','Settings of the chat'),
  narrow('chat','Search in the chat'),
  narrow('work','Work is open'),
  narrow('work','Edit with its diff'),
  narrow('trouble','Error, warning and note between the steps'),
  narrow('trouble','Unknown error with a long text'),
  narrow('message-field','Draft with Markdown'),
  narrow('message-field','Messages wait for the end of the work'),
  narrow('message-field','Menu of the plus with skills and prompts'),
  narrow('voice','Recording did not become text'),
  narrow('voice','Choice of the voice'),
  {name:'Narrow: list of the chats is open',width:420,open:({press}) => press('#sidebarToggle')},
  {name:'Narrow: side panel is open',width:420,open:({press}) => press(['button','Open side panel'])},
  {name:'Very narrow window',width:300},
  {name:'Window of a middle width',width:760},
  {name:'List of the chats is closed',open:({press}) => press('#sidebarToggle')},
  {name:'Window fills the screen',async open({host,see}) {
    host.fromApp({type:'size',maximized:true});
    await see(['button','Restore']);
  }},
  {name:'Menu of the tab of a chat',async open({pressRight,see}) {
    await pressRight('.chat-tab.current [role=tab]');
    await see(['.tab-menu','Rename']);
  }},
  {name:'Menu of the tab of a chat next to another',async open({pressRight,key,see}) {
    await key('Control+t','.chat-tab.current [role=tab]');
    await pressRight('.chat-tab:not(.current) [role=tab]');
    await see(['.tab-menu','Close Others']);
  }},
  {name:'Card and question from the tab of a chat',async open({press,pressRight,key,see}) {
    const tab = '.chat-tab.current [role=tab]';
    const choose = async name => {
      await pressRight(tab);
      await press(['.tab-menu button',name]);
      await see('.confirm');
    };
    await choose('Change Color');
    await key('Escape','.confirm.piece');
    await key('F2',tab);
    await see('.confirm.piece input');
    await key('Escape','.confirm.piece input');
    await choose('Delete');
    await key('Escape','.confirm:not(.piece) button');
    await choose('Change Icon');
    await key('Escape','.confirm.piece input');
    // A tab without an agent has the same choices.
    await press('.sidebar-head [data-action=tab]');
    await pressRight(['#tree .row','New tab']);
    await press(['.sidebar-menu button','Change Color']);
    await see('.confirm.piece .color-choices');
  }},
  {name:'Name, icon and color of a chat from a command',async open({press,key,see}) {
    const look = async () => {
      await key('Control+Shift+P','#input');
      await press(['.pop-row','Rename Session']);
      await see('#chatLook');
    };
    await look();
    // A press on the tab closes the card.
    await press('.chat-tab.current [role=tab]');
    await look();
  }},
  {name:'Very long name of the chat',world:({list}) => ({list:list().map(item => item.name === 'Shop' ? {...item,children:item.children.map(chat => chat.id === 'retry' ? {...chat,name:'Payment retries that must never charge a customer twice, also when the bank answers late and the user presses the button again'} : chat)} : item)})},
  zoomed('Larger text',4,'Control+='),
  zoomed('Largest text',7,'Control+='),
  zoomed('Smallest text',4,'Control+-'),
  tooltip('a link of the answer',['#chat .reply a','pay.js']),
  tooltip('a button of the message field',['#composer button','Emoji']),
  tooltip('a button of the title bar',['button','Find in this chat']),
  tooltip('a button at the edge of the window',['button','Close']),
  lost('Agent host is not there','The part of Circus that talks to the agents did not start: spawn node ENOENT'),
  lost('WSL does not answer','The chats of this Circus are in WSL (Ubuntu), and it does not answer: it has not answered for 60 seconds. Circus goes on waiting.'),
  lost('Node.js is downloaded at the first start','Circus downloads Node.js, which the agents need. This happens only once.',{world:({newChat}) => ({selected:'new',list:[newChat()],talks:{}})})
]};
