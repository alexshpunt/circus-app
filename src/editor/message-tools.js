// What extensions add to each field for the agent: buttons to the left of the microphone, the microphone itself, and the voice
// that answers in a conversation. The message field and the fields inside blocks, see answer-field.js, have the same ones.
/**
 * main: the message field, see addField(). drawing(name): the HTML of an icon. changed(): draws the message field again.
 */
module.exports = function createMessageTools({main,drawing,changed}) {
  const buttons = new Set(),fields = new WeakMap();
  // Blocks come and go with the answers, and nobody tells when. So nothing here holds their fields.
  const rows = new Set();
  let voices = 0,current;

  const handleOf = ({canWrite,insert,attach}) => ({
    /** Puts a text at the cursor. */
    insert(text) { if (canWrite()) insert(text); },
    // A field that holds only text has no such function.
    attach:attach && (files => {if (canWrite()) attach(files)})
  });
  function drawButtons(row) {
    const {handle} = fields.get(row);
    row.replaceChildren(...[...buttons].map(({icon,title:full,textTitle = full,press}) => {
      const title = handle.attach ? full : textTitle,button = Object.assign(document.createElement('button'),{type:'button',className:'iconbtn plate voice-action',title,innerHTML:drawing(icon)});
      button.setAttribute('aria-label',title);
      button.onclick = () => press(button,handle);
      return button;
    }));
  }
  function eachRow(run) {
    for (const ref of rows) {
      const row = ref.deref();
      if (row) run(row);
      else rows.delete(ref);
    }
  }
  /**
   * row: the element for the buttons. insert(text) and attach(files) change the field. Without attach it holds only text. canWrite(): the user can change it
   * now. paint(): the microphone can come or go.
   */
  function addField({row,insert,attach,canWrite,paint}) {
    fields.set(row,{handle:handleOf({insert,attach,canWrite}),paint});
    rows.add(new WeakRef(row));
    row.classList.add('message-tools');
    drawButtons(row);
  }
  addField(main);
  return {
    addField,
    hasVoice:() => voices > 0,
    /** Returns what takes the button away. press(button, field) runs with a press. textTitle: in a field without files. */
    addButton(button) {
      buttons.add(button);
      eachRow(drawButtons);
      return () => {
        buttons.delete(button);
        eachRow(drawButtons);
      };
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
    /** The message field drew itself again, so the other fields follow. */
    paintFields:() => eachRow(row => fields.get(row).paint?.()),
    ...fields.get(main.row).handle
  };
};
