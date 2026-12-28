// The button to the left of the microphone: emoji for the text and GIFs for the message. Settings has the key for the GIFs.
const createPicker = require('./picker');
const createSettings = require('./settings');

module.exports = function startEmoji(circus) {
  const service = circus.chat.isDemo ? require('./samples') : require('./gifs');
  circus.addStyles(require('./styles'));
  const picker = createPicker(circus,service);
  circus.message.addButton({icon:'emoji',title:'Emoji and GIFs',press:picker.toggle});
  circus.addSettings(createSettings(service));
};
