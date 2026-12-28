// The button to the left of the microphone: emoji for the text and GIFs for the message.
const createPicker = require('./picker');

module.exports = function startEmoji(circus) {
  circus.addStyles(require('./styles'));
  const picker = createPicker(circus);
  circus.message.addButton({icon:'emoji',title:'Emoji and GIFs',press:picker.toggle});
};
