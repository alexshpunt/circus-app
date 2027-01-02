// The pencil below a message of the user. The message opens in a field in its own place. Send takes the chat back to the
// place before this message and sends the new text. Nothing changes before that.
const createCardActions = require('card-actions');
const NOTE = 'What came after this message leaves the chat. Changed files stay as they are.';
const isPlain = ({ctrlKey,metaKey,altKey,shiftKey,isComposing}) => !ctrlKey && !metaKey && !altKey && !shiftKey && !isComposing;

/**
 * icon: the drawing of the button. createField(changed): the field, see editor/answer-field.
 * find(row): {problem}, why the chat cannot go back to the message of this row.
 * read(row): resolves with the message as {text, files}.
 * send(row, value): resolves when the chat went back. shown(element): the user opened this.
 */
module.exports = function createEdit({icon,createField,find,read,send,shown}) {
  // The open forms by their turn: a new drawing of the row does not close them.
  const forms = new WeakMap();
  const buttonOf = row => row.querySelector(':scope>.acts>[data-edit]');

  function close(row) {
    forms.get(row.turn)?.element.remove();
    forms.delete(row.turn);
    row.classList.remove('edits');
    buttonOf(row)?.focus({preventScroll:true});
  }
  function createForm(turn, draft) {
    const element = document.createElement('div'),note = document.createElement('small'),rowOf = () => element.closest('.turn');
    const field = createField(change => {
      draft = change;
      paint();
    });
    async function submit() {
      if (!await field.finish()) return;
      const value = [field.write(draft.files),draft.text.trim()].filter(Boolean).join('\n\n');
      if (!value || element.inert) return;
      element.inert = true;
      paint('Going back…');
      try {
        await send(turn,value);
        forms.delete(turn);
      } catch (error) {
        element.inert = false;
        paint(error.message,true);
        field.focus();
      }
    }
    const actions = createCardActions({cancel:() => close(rowOf()),apply:submit,name:'Send',
      titles:['Keep the message as it is (Esc)','Go back to this message and send the new one (Enter)']});
    function paint(text = NOTE, isError = false) {
      note.textContent = text;
      note.classList.toggle('failed',isError);
      note.setAttribute('role',isError ? 'alert' : 'note');
      actions.lastElementChild.disabled = !draft.text.trim() && !draft.files.length && !draft.isRecording;
      field.paint({...draft,placeholder:'Edit the message…'});
    }
    element.className = 'message-edit card-form';
    actions.prepend(note);
    element.append(field.element,actions);
    element.addEventListener('keydown',event => {
      const isSend = event.key === 'Enter' && event.target.matches('textarea') && isPlain(event);
      if (!isSend && event.key !== 'Escape' || event.isComposing) return;
      event.preventDefault();
      // Escape in the chat stops the agent.
      event.stopPropagation();
      if (isSend) submit();
      else close(rowOf());
    });
    paint();
    return {element,focus:field.focus};
  }

  return {
    markup:() => `<button class="iconbtn" data-edit>${icon}</button>`,
    /** Draws the state of the button and the open form after each drawing of the row. */
    paint(row) {
      const button = buttonOf(row),{problem} = find(row),form = forms.get(row.turn);
      if (button) {
        button.disabled = !!problem;
        button.title = problem ?? 'Edit this message';
      }
      row.classList.toggle('edits',!!form);
      if (form && !row.contains(form.element)) row.querySelector(':scope>.u-wrap').after(form.element);
    },
    async press(row) {
      const {turn} = row;
      if (find(row).problem || forms.has(turn)) return;
      const draft = await read(row);
      if (row.turn !== turn || forms.has(turn)) return;
      const form = createForm(turn,draft);
      forms.set(turn,form);
      this.paint(row);
      form.focus();
      shown(form.element);
    }
  };
};
