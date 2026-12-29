// Speech in both directions. Voice messages: the microphone in the message field, and the page of the settings with the
// one who turns the recordings into text. Circus itself records, because the recording goes the way of each other message.
// Spoken messages: what the agents say with `hc voice say`, and the page with their voice. The half in window.js speaks.
const createPage = require('./page');
const createSpokenPage = require('./spoken-page');
const addSpokenMessages = require('./messages');

module.exports = function startVoice(circus) {
  circus.addVoiceMessages();
  circus.addStyles(require('./styles'));
  if (circus.transcription) circus.addSettings(createPage(circus));
  const spoken = createSpokenPage(circus),messages = addSpokenMessages(circus);
  circus.addSettings(spoken.page);
  circus.fromWindow(({speech,speaker}) => {
    const leave = [spoken.meet(speech),messages.meet(speaker,speech)];
    return () => {for (const run of leave) run()};
  });
};
