// What extensions add to the message field: buttons to the left of the microphone, and the microphone itself.
/**
 * row: the element for the buttons. drawing(name): the HTML of an icon. insertText(text) and attachFiles(files) change the
 * draft. canWrite(): the user can change it now. changed(): draws the field again.
 */
module.exports = function createMessageTools({row,drawing,insertText,attachFiles,canWrite,changed}) {
  let voices = 0;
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
    insert(text) { if (canWrite()) insertText(text); },
    attach(files) { if (canWrite()) attachFiles(files); }
  };
};
