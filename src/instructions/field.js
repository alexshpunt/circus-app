// One text of instructions: its field, and its changes with a way back. Settings → Instructions has it for all projects, and
// Settings → Projects in the row of each project.
const {chevron} = require('chevron'),{clockOf,nearDayOf} = require('memory/words');

/**
 * place: see client.js. nameOf(chat): the name of a chat that changed the text. file: {name, folder, read()}, a file with
 * instructions whose text the user can take over. read() resolves with null if there is none.
 */
module.exports = function createInstructionsField({client,place,label,textField,nameOf,esc,diffHtml,file}) {
  const form = document.createElement('form');
  form.className = 'settings-block instructions-field';
  form.innerHTML = `<label class="settings-field"><span>${esc(label)}</span>
      <textarea rows="${file ? 6 : 12}" spellcheck="false" placeholder="For example: Run the tests before you finish."></textarea>
    </label>
    <p role="status" data-news></p>
    <p class="settings-error" role="alert"></p>
    <div class="settings-actions">
      ${file ? `<button type="button" class="minibtn" data-copy title="Put the text of ${esc(file.name)} in ${esc(file.folder)} into the field">Copy from ${esc(file.name)}</button>` : ''}
      <button type="button" class="minibtn" data-cancel title="Discard your changes">Cancel</button>
      <button class="mainbtn" title="Save the instructions">Save</button>
    </div>
    <details class="instructions-steps"><summary title="Show who changed the instructions, and bring back a former text"><span></span>${chevron()}</summary><ol></ol></details>`;
  const $ = query => form.querySelector(query),field = $('textarea'),news = $('[data-news]'),error = $('.settings-error');
  const cancel = $('[data-cancel]'),save = $('.mainbtn'),copy = $('[data-copy]'),changes = $('.instructions-steps'),list = $('ol');
  const tools = textField(field);
  // from: the version in the field. An edit keeps it, also when there is a newer one. Dictated words can come before the text.
  let from = 0,isDirty = false,isBusy = false,isCopied = false,shown;

  function paint() {
    const now = client.now(place);
    if (now && field.value === now.text) isDirty = false;
    if (now && !isDirty && !isBusy) {
      if (field.value !== now.text) field.value = now.text;
      from = now.version;
    }
    field.readOnly = !now || isBusy;
    save.disabled = cancel.disabled = !now || isBusy || !isDirty;
    if (copy) copy.disabled = !now || isBusy;
    news.textContent = now && isDirty && from !== now.version ? 'The instructions changed while you edited them. Save replaces the new text, and Cancel shows it. You find it in the changes below.' :
      isCopied ? `${file.name} stays in the folder, and the agents read it too. Remove it there, or they get the same rules twice.` : '';
    paintSteps();
  }
  /** Runs work() with the field locked. Answers whether it went well. */
  async function locked(what, work) {
    isBusy = true;
    error.textContent = '';
    paint();
    try {
      await work();
      return true;
    } catch (reason) {
      error.textContent = `${what}: ${reason.message}`;
      return false;
    } finally {
      isBusy = false;
      paint();
    }
  }

  const who = ({by}) => by ? nameOf(by) ?? 'A closed chat' : 'You';
  function paintSteps() {
    const steps = client.stepsOf(place) ?? [],key = steps.map(({version}) => version).join();
    changes.hidden = !steps.length;
    for (const button of list.querySelectorAll('button')) button.disabled = isBusy;
    if (key === shown) return;
    shown = key;
    const open = new Set([...list.querySelectorAll('[open]')].map(row => row.dataset.version));
    // No state: only the focus is another one.
    const active = list.contains(document.activeElement) && document.activeElement.closest('[data-version]')?.dataset.version;
    changes.querySelector('summary>span').textContent = steps.length === 1 ? '1 change' : steps.length + ' changes';
    list.innerHTML = steps.map(step => `<li><details data-version="${step.version}"><summary title="Show the difference"><span class="settings-what"><span>${esc(who(step))}${step.what === 'undone' ? ' took back a change' : ''}</span>
      <small>${nearDayOf(step.time)}, ${clockOf(step.time)}</small></span>${chevron()}</summary></details></li>`).join('');
    for (const row of list.querySelectorAll('details')) {
      row.addEventListener('toggle',() => {if (row.open && row.childElementCount === 1) fill(row)});
      row.open = open.has(row.dataset.version);
      if (row.dataset.version === active) row.querySelector('summary').focus({preventScroll:true});
    }
  }
  // A long text has many lines, so a difference is drawn only when the user opens it.
  function fill(row) {
    const steps = client.stepsOf(place),step = steps.find(({version}) => String(version) === row.dataset.version);
    row.insertAdjacentHTML('beforeend',diffHtml({path:'instructions.md',before:step.before,after:step.text}));
    if (step.text === steps[0].text) return;
    row.insertAdjacentHTML('beforeend','<div class="settings-actions"><button type="button" class="minibtn" title="Make the text after this change the present one again">Bring back this text</button></div>');
    row.querySelector('button').onclick = () => locked('The former text did not come back',() => client.change(place,client.now(place).version,step.text));
  }

  field.oninput = () => {
    error.textContent = '';
    isDirty = field.value !== client.now(place)?.text;
    paint();
  };
  cancel.onclick = () => {
    isDirty = isCopied = false;
    error.textContent = '';
    paint();
    field.focus();
  };
  if (copy) copy.onclick = async () => {
    let text;
    if (!await locked(`${file.name} was not read`,async () => {text = await file.read()})) return;
    if (text === null) return void (error.textContent = `There is no ${file.name} in ${file.folder}.`);
    isCopied = true;
    field.value = [field.value.trimEnd(),text.trim()].filter(Boolean).join('\n\n');
    field.oninput();
    field.focus();
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (isBusy || !isDirty || !await tools.finish()) return;
    await locked('The instructions were not saved',async () => {
      await client.change(place,client.now(place).version,field.value);
      isDirty = isCopied = false;
    });
  };
  return {element:form,paint,focus:() => field.focus()};
};
module.exports.css = `
.instructions-steps>summary,.instructions-steps li summary {display:flex;align-items:center;gap:8px;min-height:32px;cursor:pointer}
.instructions-steps>summary {width:fit-content;color:var(--muted)}
.instructions-steps ol {margin:0;padding:0;list-style:none}
.instructions-steps li {border-top:1px solid var(--divider)}
.instructions-steps li summary {padding-block:4px}
.instructions-steps li summary>.settings-what {flex:1}
#settings .instructions-steps summary:focus-visible {outline:1px solid var(--row-focus);outline-offset:-1px}
.instructions-steps li .settings-actions {padding-block:8px}
`;
