// Emoji and GIFs: the button to the left of the microphone, the emoji under the messages, and the key for the GIFs in
// Settings. The commands for the agents are in core.ts.
const createPicker = require('./picker');
const createEmojiList = require('./emoji-list');
const createGifList = require('./gif-list');
const createSettings = require('./settings');
const addReactions = require('./reactions');

module.exports = function startEmoji(circus) {
  const {kit,message} = circus,{esc} = kit;
  const service = circus.chat.isDemo ? require('./samples') : require('./gifs').createGifs(circus.command);
  circus.addStyles(require('./styles'));
  const picker = createPicker(kit,{align:'right',lists:{
    Emoji:createEmojiList({esc,choose(sign, stays) {
      if (!stays) picker.close();
      message.insert(sign);
      // The message field takes the focus.
      if (stays) picker.focus();
    }}),
    GIFs:createGifList({kit,service,choose(file) {
      picker.close();
      message.attach([file]);
    }})
  }});
  message.addButton({icon:'emoji',title:'Emoji and GIFs',press:picker.toggle});
  let react;
  const reactions = createPicker(kit,{align:'left',lists:{Emoji:createEmojiList({esc,choose(sign) {
    reactions.close();
    react(sign);
  }})}});
  addReactions(circus,(anchor, choose) => {
    react = choose;
    reactions.toggle(anchor);
  });
  circus.addSettings(createSettings(service));
};
