// What Circus can teach the user. Each tip has a long way, or a moment, after which it comes.
// keys: the command in shortcuts.js whose keys the text shows. Without keys there, the tip never comes.
// after: how often the user takes the long way before the tip comes.
// name: what the user gets. act(textIcon): what to do. gain: what happens then, and which steps the user saves.
const shortcuts = require('shortcuts');

const cap = text => `<kbd>${text.replace('<','&lt;')}</kbd>`;
/** Each key is a cap of its own, such as Ctrl and J. The last one can be a plus. */
const caps = id => `<span class="key-caps">${shortcuts.key(id).split(/\+(?=.)/).map(cap).join('+')}</span>`;

const tips = [
  {id:'comment',keys:'comment',after:3,name:'Comment with one click',
    act:() => `${caps('comment')} on a word.`,
    gain:'The comment opens ready to type. You do not have to select the text and press Comment.'},
  {id:'record',keys:'record',after:3,name:'Speak a comment with one click',
    act:() => `${caps('record')} on a word.`,
    gain:'The recording starts at once. You do not have to select the text and press the microphone.'},
  {id:'draw',after:1,name:'Show the agent the place',
    act:textIcon => `Press the pen <span class="key-caps"><kbd>${textIcon('draw-pen')}</kbd></span> and draw on the page, such as a circle around a button.`,
    gain:'The agent gets a picture of the page with your drawing. You do not have to describe the place in words.'},
  {id:'follow',keys:'follow',after:3,name:'Let the agent finish first',
    act:() => `Send with ${caps('follow')}.`,
    gain:'The agent gets your message after its work. A message with Enter reaches it in the middle and can take it off its task.'},
  {id:'panel',keys:'panel',after:3,name:'Side panel without the mouse',
    act:() => `Press ${caps('panel')}.`,
    gain:'The panel closes to give the chat more room, and the same keys bring it back. Your hands stay on the keyboard.'},
  {id:'model',keys:'model',after:3,name:'Models without the mouse',
    act:() => `Press ${caps('model')}, then choose with the arrows and Enter.`,
    gain:'The list opens from any place in the chat. You do not have to reach for the mouse and find the button.'}
];
const byId = new Map(tips.map(tip => [tip.id,tip]));

module.exports = {tips,find:id => byId.get(id),canShow:({keys}) => !keys || !!shortcuts.key(keys)};
