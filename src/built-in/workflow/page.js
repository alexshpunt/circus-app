// The list of the profiles in the order of the user, or the form of one of them in its place.
const createEditor = require('./editor');

module.exports = function createPage(circus) {
  const {agents,profiles} = circus,{menu,chevron,esc} = circus.kit,box = document.createElement('div');
  box.className = 'workflow';
  box.innerHTML = `<h2>Workflow</h2>
    <p>An agent can start other agents as its helpers. A profile says when to use a kind of helper and what runs it. Agents look at the profiles first and choose one that fits the task.</p>
    <div class="workflow-list"><div class="settings-head"><h3>Profiles</h3><button class="minibtn" data-do="add" title="Describe a kind of helper">New profile…</button></div>
      <p data-note></p><ul class="settings-agents"></ul><p class="settings-error" role="alert"></p></div>`;
  const find = query => box.querySelector(query),rows = find('ul'),note = find('[data-note]'),add = find('[data-do=add]');
  // The name of the profile in the form, null for a new one, and undefined while the list shows.
  let edited,finish,shown = '';
  const editor = createEditor(circus,{leave:() => closeEditor(edited),isTaken,save});
  box.append(editor.form);

  const list = () => profiles.list() ?? [];
  const isSame = (one, other) => one.toLowerCase() === other.toLowerCase();
  const placeOf = name => list().findIndex(profile => isSame(profile.name,name));
  function isTaken(name) {
    return placeOf(name) >= 0 && !(edited && isSame(name,edited));
  }

  const describe = ({agent,model,effort}) => [agents.list().find(({id}) => id === agent)?.name ?? agent,model && agents.modelName(agent,model),effort]
    .filter(Boolean).join(' · ');
  function drawRow(profile, index) {
    const name = esc(profile.name),{fallback} = profile;
    return `<li><div class="settings-agent"><span class="who">${agents.icon(profile.agent)}<span>${name}</span></span>
        <button class="minibtn" data-edit="${index}" title="Change ${name}">Edit</button>
        <button class="minibtn" data-more="${index}" title="Move or remove ${name}"><span>More</span>${chevron()}</button></div>
      <p>${esc(profile.description)}</p>
      <p class="runs">${esc(describe(profile))}${fallback ? `<br>Fallback: ${esc(describe(fallback))}` : ''}</p></li>`;
  }
  function paint() {
    const isEditing = edited !== undefined,known = !!profiles.list(),next = list().map(drawRow).join('');
    find('.workflow-list').hidden = find('h2').hidden = isEditing;
    editor.form.hidden = !isEditing;
    note.textContent = !known ? 'This version of Circus Core has no profiles. Update it to use them.' :
      next ? '' : 'No profiles yet. Without them an agent chooses the model of a helper itself.';
    add.hidden = !known;
    if (next !== shown) rows.innerHTML = shown = next;
    rows.hidden = !next;
  }
  function openEditor(profile) {
    finish = circus.kit.settingsStep(box,profile ? `Edit ${profile.name}` : 'New profile',editor.cancel);
    edited = profile?.name ?? null;
    paint();
    editor.open(profile);
  }
  function closeEditor(name) {
    edited = undefined;
    say('');
    paint();
    finish();
    focusOn('edit',name ? placeOf(name) : -1);
  }
  const focusOn = (action, index) => (rows.querySelector(`[data-${action}="${index}"]`) ?? add).focus();
  const say = text => {find('.workflow-list .settings-error').textContent = text};

  // Another window can have changed the list since the form opened.
  async function save(profile) {
    const next = [...list()],index = edited ? placeOf(edited) : -1;
    next.splice(index < 0 ? next.length : index,index < 0 ? 0 : 1,profile);
    await profiles.save(next);
    closeEditor(profile.name);
  }
  function change(next) {
    say('');
    profiles.save(next).catch(error => say(`The profiles were not saved: ${error.message}`));
  }
  function openMore(anchor, index) {
    const next = [...list()],[profile] = next.splice(index,1);
    const move = to => {
      change(next.toSpliced(to,0,profile));
      focusOn('more',to);
    };
    menu({anchor,width:180,align:'right',items:[
      {name:'Move up',off:!index,run:() => move(index - 1)},
      {name:'Move down',off:index === next.length,run:() => move(index + 1)},
      {name:'Remove',run() {
        change(next);
        // The next profile takes the place of the removed one.
        focusOn('more',Math.min(index,next.length - 1));
      }}
    ],onPick:({run}) => run()});
  }
  box.onclick = ({target}) => {
    const button = target.closest('button'),{edit,more} = button?.dataset ?? {};
    if (button === add) openEditor();
    if (edit) openEditor(list()[edit]);
    if (more) openMore(button,Number(more));
  };
  return {name:'Workflow',icon:'Org',box,paint,fromHost:true};
};
