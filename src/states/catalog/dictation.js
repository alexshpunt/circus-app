// The fields that hold only text: the microphone writes the words of the user into them.
const {useVoice,openMicrophone,runs,NO_CREDIT,WORDS} = require('catalog/voice').parts,{hostWith,openPage} = require('catalog/settings').parts;
const {giveMicrophone} = require('sound');
const MIC = '.only-text [title=Dictate]',TIME = '.only-text .time';
const never = () => new Promise(() => {});

/** The user dictates into the instructions for all agents. last(stage): what comes after the first second. */
const dictates = (name, {voice,microphone,last} = {}) => ({name,world:{host:{...hostWith(),...useVoice(voice)}},async open(stage) {
  await openMicrophone(stage,microphone);
  await openPage(stage,'Instructions');
  await stage.type('.settings-page textarea','Be short.');
  await stage.press('.settings-page ' + MIC);
  if (!microphone?.fails) await runs(stage,'.settings-page ' + TIME);
  await last?.(stage);
}});
const ended = last => async stage => {
  await stage.press('.settings-page [data-voice=keep]');
  await last(stage);
};
const written = ({until,find}) => until(() => find('.settings-page textarea').some(({value}) => value.includes(WORDS)),'the words');
/** The sidebar can use the microphone of another chat than the one that the user sees. */
function giveAll(view) {
  giveMicrophone(view);
  for (const frame of Array.from(view)) giveAll(frame);
}
/** The same in a dialog of the sidebar. */
const inDialog = (name, buttons, field, last) => ({name,world:{host:useVoice(),start:{outside:true}},async open(stage) {
  await openMicrophone(stage);
  for (const button of buttons) await stage.press(button);
  await stage.see(field);
  giveAll(window);
  await last?.(stage);
}});

module.exports = {place:'Dictation',states:[
  dictates('Words for the instructions are recorded'),
  dictates('Recording for the instructions becomes text',{voice:{written:never()},last:ended(({see}) => see(['.only-text','Transcribing']))}),
  dictates('Dictated words are in the instructions',{last:ended(written)}),
  dictates('Words for the instructions did not become text',{voice:{written:{error:NO_CREDIT}},last:ended(({see}) => see(['.only-text','no credit left']))}),
  dictates('Dictation without a microphone',{microphone:{fails:'NotFoundError'},last:({see}) => see(['.only-text','There is no microphone'])}),
  {name:'Emoji for the instructions',world:{host:{...hostWith(),...useVoice()}},async open(stage) {
    await openPage(stage,'Instructions');
    await stage.press('.settings-page [title=Emoji]');
    await stage.see('.emoji-content');
  }},
  inDialog('Idea can be dictated',['#feedback','.feedback [value=idea]'],'.feedback .only-text textarea'),
  inDialog('Idea is recorded',['#feedback','.feedback [value=idea]'],'.feedback .only-text textarea',async stage => {
    await stage.press('.feedback [title=Dictate]');
    await runs(stage,'.feedback .time');
  }),
  inDialog('Report of a bug can be dictated',['#feedback','.feedback [value=bug]'],'.feedback textarea')
]};
