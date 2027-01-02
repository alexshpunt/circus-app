// The field of a question that expects a long text, such as an editor that an extension opens. It stands in the card of the
// question and begins with the text that the agent gave.
const isSend = ({key,ctrlKey,metaKey,altKey,shiftKey,isComposing}) => key === 'Enter' && (ctrlKey || metaKey) && !altKey && !shiftKey && !isComposing;

/** send(text): the user answers. changed(): the user typed. textField: see editor/text-fields.js. */
module.exports = function createAnswerForm({send,changed,textField}) {
  // What the user typed for the question with this ID: {id, text}.
  let typed;
  return {
    /** Puts the field into its place in the card. field: {id, text}. */
    show(card, {id,text}) {
      const input = card.querySelector('textarea'),tools = textField(input);
      const answer = async () => {if (await tools.finish()) send(input.value)};
      input.value = typed?.id === id ? typed.text : text;
      input.addEventListener('input',() => {
        typed = {id,text:input.value};
        changed();
      });
      input.addEventListener('keydown',event => {
        if (!isSend(event)) return;
        event.preventDefault();
        event.stopPropagation();
        answer();
      });
      card.querySelector('[data-send]').addEventListener('click',answer);
    },
    /** What the user did not send yet stays over a reload. */
    save:() => typed,
    restore(kept) { typed = kept; }
  };
};
