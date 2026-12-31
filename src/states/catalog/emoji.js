// The popup of the emoji in the message field and under an answer, and the page GIFs of the settings.
const {hostWith,openPage,FULL} = require('catalog/settings').parts,{never,wrong} = require('catalog/speech').parts;
const then = (...steps) => async stage => {for (const step of steps) await step(stage)};
const press = (...places) => async stage => {for (const place of places) await stage.press(place)};
const sees = (...place) => ({see}) => see(place);
const RECENT = ['🎉','👍','🍞','🚀','😂'],STORED = {'circus.emoji.favorites':['🍰','🥐','❤️'],'circus.emoji.recent':RECENT};
const picker = (name, open, more) => ({name:'Emoji: ' + name,...more,async open(stage) {
  await stage.press(['button','Emoji']);
  await stage.see('.emoji-picker [data-sign]');
  await open?.(stage);
}});

/** An old Circus Core or a full disk refuses the reaction. */
const reacts = (name, open, more) => ({name:'Reaction: ' + name,...more,async open(stage) {
  await stage.press(['#chat button','React']);
  await stage.see('.emoji-picker [data-sign]');
  await open(stage);
}});

const gif = (name, open, given = {}) => ({name:'GIFs in the settings: ' + name,world:{host:hostWith({runCommand([command,,action]) {
  const answer = {show:{hasKey:false},...given}[action ? action.slice(2) : 'show'];
  return command !== 'gifs' || !answer ? {error:'Circus Core is too old for this.'} : typeof answer === 'function' ? answer() : answer;
}})},async open(stage) {
  await openPage(stage,'GIFs');
  await open?.(stage);
}});
const key = ({type}) => type('.gif-key input','example-key'),save = press('.gif-key .mainbtn'),HAS = {show:{hasKey:true}},saved = ({until,find}) => until(() => find('.gif-key [title="Forget the key"]')[0],'the button Remove');

module.exports = {place:'Emoji and GIFs',states:[
  picker('favorites and the last used ones',undefined,{stored:STORED}),
  picker('group of the row',press('.emoji-groups [data-group=Flags]')),
  picker('chosen with the keyboard',then(({key}) => key('ArrowDown','.emoji-picker input'),({key}) => key('ArrowRight'))),
  picker('in the message field',press('.emoji-picker [data-sign="😀"]')),
  picker('narrow window',undefined,{width:420,stored:STORED}),
  reacts('of the user',then(press('.emoji-picker [data-sign="😀"]'),sees('#chat .reaction'))),
  reacts('was not saved',then(press('.emoji-picker [data-sign="😀"]'),({hold}) => hold(['.toast,#toast','The reaction is not saved'])),{world:{host:{entryFails:FULL}}}),
  gif('no key yet'),
  gif('key is saved',saved,HAS),
  gif('form without the key',then(save,sees('.settings-error','Paste the key.'))),
  gif('key is checked',then(key,save,sees('.gif-key','Checking…')),{set:never}),
  gif('key is wrong',then(key,save,sees('.settings-error','does not know this key')),{set:wrong('KLIPY does not know this key.')}),
  gif('no network',then(key,save,sees('.settings-error','Is there a network?')),{set:wrong('KLIPY does not answer. Is there a network?')}),
  gif('key was not removed',then(saved,press('.gif-key [title="Forget the key"]'),sees('.settings-error',FULL)),{...HAS,forget:wrong(FULL)}),
  gif('Circus Core is too old',sees('.settings-error','too old'),{show:undefined})
]};
