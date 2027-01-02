// The form of one profile. What the user typed stays until it is saved or cancelled.
const createChoice = require('./choice');

const field = (name, label, control, hint = '') => `<label class="settings-field"><span>${label}</span>${control}
  ${hint && `<small>${hint}</small>`}<span class="settings-error" role="alert" data-error="${name}"></span></label>`;

/**
 * save(profile) resolves when the profile is stored. leave() goes back to the list. isTaken(name) tells whether another
 * profile has the name.
 */
module.exports = function createEditor(circus, {save,leave,isTaken}) {
  const form = document.createElement('form'),{agents} = circus;
  form.noValidate = true;
  form.className = 'settings-card';
  form.innerHTML = `    ${field('name','Name','<input name="name" autocomplete="off" spellcheck="false">')}
    ${field('description','When to use it','<textarea name="description" rows="2"></textarea>','Agents read this to choose.')}
    <div class="workflow-choices"></div>
    <p>The fallback starts if the agent or the model above cannot start.</p>
    ${field('instructions','Instructions','<textarea name="instructions" rows="3"></textarea>','They go to the helper before its task. You can leave them out.')}
    <p class="settings-error" role="alert" data-error="save"></p>
    <div class="settings-actions"><button type="button" class="minibtn" title="Leave without a change">Cancel</button>
      <button class="mainbtn" title="Save the profile">Save</button></div>`;
  const first = createChoice(circus,{label:'Runs on'}),fallback = createChoice(circus,{label:'Fallback',none:'No fallback'});
  form.querySelector('.workflow-choices').append(first.box,fallback.box);
  const {name,description,instructions} = form.elements,[cancel,submit] = form.querySelectorAll('.settings-actions button');
  const fields = [description,instructions].map(field => circus.kit.textField(field));
  const say = (place, text) => {form.querySelector(`[data-error=${place}]`).textContent = text};

  /** Returns the field with the first mistake. */
  function findMistake() {
    const own = name.value.trim();
    say('name',!own ? 'Give the profile a name.' : isTaken(own) ? `There is already a profile ${own}.` : '');
    say('description',description.value.trim() ? '' : 'Say when to use the profile.');
    return [name,description].find(({name:place}) => form.querySelector(`[data-error=${place}]`).textContent);
  }
  function read() {
    const extra = instructions.value.trim();
    return {name:name.value.trim(),description:description.value.trim(),...first.get(),
      ...(fallback.get() && {fallback:fallback.get()}),...(extra && {instructions:extra})};
  }
  form.onsubmit = async event => {
    event.preventDefault();
    for (const field of fields) if (!await field.finish()) return;
    const mistake = findMistake();
    if (mistake) return mistake.focus();
    say('save','');
    submit.disabled = cancel.disabled = true;
    try { await save(read()); } catch (error) { say('save',`The profile was not saved: ${error.message}`); }
    submit.disabled = cancel.disabled = false;
  };
  form.oninput = ({target}) => {if (target !== instructions) say(target.name,'')};
  cancel.onclick = leave;

  return {
    form,cancel:() => cancel.click(),
    /** profile: absent for a new one. */
    open(profile) {
      const {agent,model,effort} = profile ?? {agent:agents.list()[0]?.id};
      name.value = profile?.name ?? '';
      description.value = profile?.description ?? '';
      instructions.value = profile?.instructions ?? '';
      first.set({agent,...(model && {model}),...(effort && {effort})});
      fallback.set(profile?.fallback ?? null);
      for (const place of ['name','description','save']) say(place,'');
      name.focus();
    }
  };
};
