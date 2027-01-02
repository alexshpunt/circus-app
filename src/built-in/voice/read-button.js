// Reading aloud in the voice of the chat: the button below a finished answer, which reads the messages on which the
// agent stopped, and the button over a selected text.
const spokenWords = require('./spoken-words');

const NEW = {title:'Read aloud',icon:'read-aloud'},READING = {title:'Stop reading',icon:'read-stop'};
// The computer has the sound of all these words, so it plays at once and costs nothing.
const KEPT = {title:'Listen again',icon:'read-again'};

/** openSettings(): opens Settings → Spoken messages. Returns {meet(speaker, speech)}: both come from the half in the window. */
module.exports = function addReadButton(circus, openSettings) {
  const {chat,kit} = circus;
  let speaker,speech;

  /** show(): scrolls to the place of the words. */
  async function read(id, text, show) {
    const words = spokenWords(text);
    if (!words) return kit.toast('This message has no words to read aloud.');
    await speech.read();
    if (speech.problem()) return kit.toast(`The message was not read: ${speech.problem()}`);
    // Without a voice there is nothing to press for.
    if (!speech.state()?.models.length) return openSettings();
    speaker.read({id,chat:chat.id,text:words,show,failed:reason => kit.toast(`The message was not read: ${reason}`)});
  }
  circus.addSelectionAction({name:'Read aloud',icon:kit.textIcon('read-aloud'),run(words) {
    if (!speaker) return;
    const place = getSelection().anchorNode?.parentElement;
    const show = place?.closest('#chat') ? () => {if (place.isConnected) chat.showPlace(place)} : undefined;
    return read('selection',words,show);
  }});
  const footer = circus.addMessageFooter((box, {last,firstId,lastId}) => {
    // Only a finished answer of the agent has it.
    const id = speaker && last ? lastId : undefined;
    box.message = {id,last,firstId};
    if (box.read !== last) Object.assign(box,{read:last,words:id && spokenWords(last)});
    const isReading = !!id && speaker.isReading(id),isKept = !!id && speaker.isKept(chat.id,box.words);
    const {title,icon} = isReading ? READING : isKept ? KEPT : NEW,state = id ? icon : '';
    if (box.dataset.state === state) return;
    const hadFocus = box.contains(document.activeElement);
    box.dataset.state = state;
    box.innerHTML = id ? `<button type="button" class="iconbtn" title="${title}" aria-label="${title}">${kit.textIcon(icon)}</button>` : '';
    const button = box.querySelector('button');
    if (!button) return;
    if (hadFocus) button.focus();
    button.onclick = () => {
      const {id,last,firstId} = box.message;
      if (speaker.isReading(id)) speaker.stopReading(id); else read(id,last,() => chat.showAnswer(firstId));
    };
  });
  return {
    meet(given, givenSpeech) {
      speaker = given;
      speech = givenSpeech;
      // Another voice has other sounds.
      const stops = [speaker.watchReadings(footer.update),speech.watch(footer.update)];
      footer.update();
      return () => {
        for (const stop of stops) stop();
        speaker = speech = undefined;
        footer.update();
      };
    }
  };
};
