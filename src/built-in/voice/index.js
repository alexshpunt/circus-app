// Settings → Voice messages: who turns the recordings of the user into text.
const createPage = require('./page');

module.exports = function startVoice(circus) {
  if (!circus.transcription) return;
  circus.addStyles(require('./styles'));
  circus.addSettings(createPage(circus));
};
