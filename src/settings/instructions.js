// Settings → Instructions. A change to another setting must not replace an unfinished edit.
module.exports = function createInstructions({source,textField}) {
  const box = document.createElement('div');
  box.innerHTML = `<h2>Instructions</h2>
    <p>Circus gives these instructions to every agent and helper, including those on other machines.</p>
    <div class="settings-card"><form class="settings-block">
      <label class="settings-field"><span>Instructions for all agents</span>
        <textarea rows="12" spellcheck="false" placeholder="For example: Run the tests before you finish."></textarea>
      </label>
      <p class="settings-error" role="alert"></p>
      <div class="settings-actions">
        <button type="button" class="minibtn" title="Discard your changes">Cancel</button>
        <button class="mainbtn" title="Save the instructions">Save</button>
      </div>
    </form></div>
    <p class="settings-foot">Start a new chat to use the change with any agent. To remove the instructions, clear the field and save.</p>
    <p class="needs-core">This needs a newer Circus Core.</p>`;
  const form = box.querySelector('form'),field = form.querySelector('textarea'),error = form.querySelector('.settings-error');
  const cancel = form.querySelector('.minibtn'),save = form.querySelector('.mainbtn');
  const tools = textField(field);
  let dirty = false,saving = false;

  function paint() {
    const {instructions} = source.settings(),old = typeof instructions !== 'string';
    box.querySelector('.settings-card').hidden = box.querySelector('.settings-foot').hidden = old;
    box.querySelector('.needs-core').hidden = !old;
    if (old) return;
    if (!dirty && !saving && field.value !== instructions) field.value = instructions;
    field.readOnly = saving;
    save.disabled = cancel.disabled = saving || !dirty;
    save.textContent = saving ? 'Saving…' : 'Save';
  }
  field.oninput = () => {
    error.textContent = '';
    dirty = field.value !== source.settings().instructions;
    paint();
  };
  cancel.onclick = () => {
    dirty = false;
    error.textContent = '';
    paint();
    field.focus();
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (saving || !dirty || !await tools.finish()) return;
    saving = true;
    error.textContent = '';
    paint();
    try {
      await source.changeSettings({...structuredClone(source.settings()),instructions:field.value});
      dirty = false;
    } catch (reason) {
      error.textContent = 'The instructions were not saved: ' + reason.message;
    } finally {
      saving = false;
      paint();
    }
  };
  return {id:'instructions',group:'Agents',name:'Instructions',icon:'Document text',box,paint};
};
