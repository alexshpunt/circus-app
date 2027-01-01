// The button below a finished answer that reads its last message aloud, in the voice of its chat.
const spokenWords = require('./spoken-words');

/** openSettings(): opens Settings → Spoken messages. Returns {meet(speaker, speech)}: both come from the half in the window. */
module.exports = function addReadButton(circus, openSettings) {
  const {chat,kit} = circus;
  let speaker,speech;

  async function read(id, text) {
    const words = spokenWords(text);
    if (!words) return kit.toast('This message has no words to read aloud.');
    await speech.read();
    if (speech.problem()) return kit.toast(`The message was not read: ${speech.problem()}`);
    // Without a voice there is nothing to press for.
    if (!speech.state()?.models.length) return openSettings();
    speaker.read({id,chat:chat.id,text:words,failed:reason => kit.toast(`The message was not read: ${reason}`)});
  }
  const footer = circus.addMessageFooter((box, {ids,last}) => {
    // Only a finished answer of the agent has it.
    const id = speaker && last ? ids.at(-1) : undefined;
    box.message = {id,last};
    const isReading = !!id && speaker.isReading(id),state = id ? `${isReading}` : '';
    if (box.dataset.state === state) return;
    const hadFocus = box.contains(document.activeElement);
    box.dataset.state = state;
    const title = isReading ? 'Stop reading' : 'Read aloud';
    box.innerHTML = id ? `<button type="button" class="iconbtn" title="${title}" aria-label="${title}">${kit.textIcon(isReading ? 'read-stop' : 'read-aloud')}</button>` : '';
    const button = box.querySelector('button');
    if (!button) return;
    if (hadFocus) button.focus();
    button.onclick = () => {
      const {id,last} = box.message;
      if (speaker.isReading(id)) speaker.stopReading(id); else read(id,last);
    };
  });
  return {
    meet(given, givenSpeech) {
      speaker = given;
      speech = givenSpeech;
      const stopWatching = speaker.watchReadings(footer.update);
      footer.update();
      return () => {
        stopWatching();
        speaker = speech = undefined;
        footer.update();
      };
    }
  };
};
