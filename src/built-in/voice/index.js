// Voice messages: the microphone in the message field, and the page of the settings with the one who turns the recordings
// into text. Circus itself records, because the recording goes the way of each other message.
const createPage = require('./page');

module.exports = function startVoice(circus) {
  circus.addVoiceMessages();
  if (!circus.transcription) return;
  circus.addStyles(require('./styles'));
  circus.addSettings(createPage(circus));
};
