const find = (place, name) => require('catalog/' + place).states.find(state => state.name === name);
/** A state of another place in a narrow window. */
const narrow = (place, name, width = 420) => ({...find(place,name),name:'Narrow: ' + name.toLowerCase(),width});
const zoomed = (name, presses, keys) => ({name,async open({key,see}) {
  for (let count = 0; count < presses; count++) await key(keys,'#input');
  await see('#zoomPanel');
}});
const tooltip = (name, place) => ({name:'Tooltip: ' + name,async open({hover,see}) {
  await hover(place);
  await see('[role=tooltip]');
}});
const lost = (name, reason, more) => ({name,...more,async open({host,see}) {
  host.fromApp({type:'agents',message:{op:'unavailable',message:reason}});
  await see('#chat');
}});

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
  {name:'Narrow: list of the chats is open',width:420,open:({press}) => press(['button','Projects and chats'])},
  {name:'Narrow: side panel is open',width:420,open:({press}) => press(['button','Open the side panel'])},
  {name:'Very narrow window',width:300},
  {name:'Window of a middle width',width:760},
  {name:'List of the chats is closed',open:({press}) => press(['button','Projects and chats'])},
  {name:'Window fills the screen',async open({host,see}) {
    host.fromApp({type:'size',maximized:true});
    await see(['button','Restore']);
  }},
  {name:'Main menu',open:({press}) => press(['button','Main menu (F10)'])},
  {name:'Very long name of the chat',world:({list}) => ({list:list().map(item => item.name === 'Shop' ? {...item,children:item.children.map(chat => chat.id === 'retry' ? {...chat,name:'Payment retries that must never charge a customer twice, also when the bank answers late and the user presses the button again'} : chat)} : item)})},
  zoomed('Larger text',4,'Control+='),
  zoomed('Largest text',7,'Control+='),
  zoomed('Smallest text',4,'Control+-'),
  tooltip('a button of the message field',['#composer button','Emoji']),
  tooltip('a button of the title bar',['button','Find in this chat']),
  tooltip('a button at the edge of the window',['button','Close']),
  lost('Agent host is not there','The part of Circus that talks to the agents did not start: spawn node ENOENT'),
  lost('WSL does not answer','The chats of this Circus are in WSL (Ubuntu), and it does not answer: it has not answered for 60 seconds. Circus goes on waiting.'),
  lost('Node.js is downloaded at the first start','Circus downloads Node.js, which the agents need. This happens only once.',{world:({newChat}) => ({selected:'new',list:[newChat()],talks:{}})})
]};
