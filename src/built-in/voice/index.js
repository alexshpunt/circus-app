// Speech in both directions. Voice messages: the microphone in the message field, and the page of the settings with the
// one who turns the recordings into text. Circus itself records, because the recording goes the way of each other message.
// Spoken messages: what the agents say with `circus voice say`, and the page with their voice. Both can differ in one chat. The half in window.js speaks.
// It also reads aloud what the user asks for, such as a finished answer. The player at the top of each chat has what
// sounds now.
const createPage = require('./page');
const createSpokenPage = require('./spoken-page');
const addSpokenMessages = require('./messages');
const addChatVoice = require('./chat-voice');
const addReadButton = require('./read-button');
const addPlayer = require('./player');

module.exports = function startVoice(circus) {
  circus.addVoiceMessages();
  circus.addStyles(require('./styles'));
  const textPage = circus.transcription && circus.addSettings(createPage(circus));
  const spoken = createSpokenPage(circus),messages = addSpokenMessages(circus);
  const voicePage = circus.addSettings(spoken.page);
  const chatVoice = addChatVoice(circus,{voice:voicePage.open,text:textPage?.open});
  const readButton = addReadButton(circus,voicePage.open),player = addPlayer(circus);
  circus.fromWindow(({speech,speaker}) => {
    const leave = [spoken.meet(speech),messages.meet(speaker,speech),chatVoice.meet(speaker,speech),readButton.meet(speaker,speech),
      player.meet(speaker)];
    return () => {for (const run of leave) run()};
  });
};
