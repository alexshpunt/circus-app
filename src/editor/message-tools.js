// What extensions add to the message field: buttons to the left of the microphone, the microphone itself, and
// the voice that answers in a conversation.
/**
 * row: the element for the buttons. drawing(name): the HTML of an icon. insertText(text) and attachFiles(files) change the
 * draft. canWrite(): the user can change it now. changed(): draws the field again.
 */
module.exports = function createMessageTools({row,drawing,insertText,attachFiles,canWrite,changed}) {
  let voices = 0,current;
  return {
    hasVoice:() => voices > 0,
    /** Returns what takes the button away. press(button) runs with a press. */
    addButton({icon,title,press}) {
      const button = Object.assign(document.createElement('button'),{type:'button',className:'iconbtn plate voice-action',title,innerHTML:drawing(icon)});
      button.setAttribute('aria-label',title);
      button.onclick = () => press(button);
      row.append(button);
      return () => button.remove();
    },
    addVoice() {
      voices++;
      changed();
      return () => {
        voices--;
        changed();
      };
    },
    /** The voice of the agents, or undefined. See addSpeaker in extensions/api.js. */
    speaker:() => current,
    addSpeaker(speaker) {
      current = speaker;
      changed();
      return () => {
        if (current !== speaker) return;
        current = undefined;
        changed();
      };
    },
    update:changed,
    insert(text) { if (canWrite()) insertText(text); },
    attach(files) { if (canWrite()) attachFiles(files); }
  };
};
