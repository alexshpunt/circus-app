// Settings → Projects: all projects, also the closed ones, and whether a folded project in the sidebar shows its chats.
const {createExamples} = require('settings/examples'),createDialog = require('prompt-dialog');
const {tree,project,linedProject,calls} = require('sidebar/samples');
const chats = [['claude','working'],['codex','needs'],['pi','done']];
const count = (number, one, many = one+'s') => number ? `${number} ${number === 1 ? one : many}` : '';

/** sidebar: gives the sidebar of the window, which has the projects and the choice for all windows. */
module.exports = function createProjectSettings({sidebar,esc,toast,trash}) {
  const box = document.createElement('div');
  box.className = 'settings-projects';
  box.innerHTML = `<h2>Projects</h2>
    <p>A closed project is not in the sidebar. Circus keeps its name, look, folder, instructions, memory and tasks.</p>
    <p class="settings-foot" data-none>No projects. The button New project in the sidebar makes one.</p>
    <ul class="settings-agents" data-projects></ul>
    <p class="settings-foot" data-about>Close Project in the menu of a project closes it. To open it again, press Open, or choose its folder for a new project.</p>
    <h3>Folded projects</h3>
    <p>A folded project can show its active chats in a second line: those that work, need you, failed or finished something new. A press on an icon opens this chat, and the project stays folded. With the name only, the row has the light of its most urgent chat.</p>
    <div class="settings-card"><div class="settings-block" data-looks></div></div>
    <dialog aria-labelledby="heading"></dialog>`;
  const $ = name => box.querySelector(`[data-${name}]`),dialog = box.querySelector('dialog'),show = createDialog(dialog);
  const kept = () => sidebar().kept;
  const looks = createExamples({label:'A folded project with three active chats',place:'sidebar',options:() => [
    {value:'line',name:'Second line',html:tree(linedProject('Website',chats,{word:calls('needs','1 needs you')}))},
    {value:'name',name:'Name only',html:tree(project('Website',{state:'needs'}))}
  ],choose(value) {
    sidebar().setProjectLook(value);
    paint();
  }});
  $('looks').append(looks.box);

  // The list can come again while the user is in it.
  function paintProjects() {
    const all = kept().all(),held = box.contains(document.activeElement) && document.activeElement.closest('[data-do]');
    const place = held && {id:held.closest('li').dataset.project,action:held.dataset.do};
    $('none').hidden = all.length > 0;
    $('about').hidden = $('projects').hidden = !all.length;
    $('projects').innerHTML = all.map(({id,name,icon,folder,depth,chats,isOpen}) => {
      const title = esc(name),about = [isOpen ? '' : 'Closed',count(chats,'chat')].filter(Boolean).join(' · ');
      return `<li data-project="${esc(id)}" style="--depth:${Math.min(depth,4)}"><div class="settings-agent"><span class="who">${icon}<span class="named"><span>${title}</span>${folder ? `<small title="${esc(folder)}"><bdi dir="ltr">${esc(folder)}</bdi></small>` : ''}</span></span><span class="kept">${about}</span>
        ${isOpen ? '' : `<button class="minibtn" data-do="open" title="Put ${title} back into the sidebar">Open</button>`}<button class="icon-button" data-do="remove" title="Delete ${title}" aria-label="Delete ${title}">${trash}</button></div></li>`;
    }).join('');
    if (place) focusRow(all.findIndex(({id}) => id === place.id),place.action);
  }
  // Without the button, or after the row went, its neighbor gets the focus.
  function focusRow(at, action) {
    const rows = [...$('projects').children],row = rows[Math.min(Math.max(at,0),rows.length - 1)];
    (row?.querySelector(`[data-do=${action}]`) ?? row?.querySelector('[data-do]'))?.focus();
  }
  async function askToRemove(project, at) {
    const contents = await kept().contents(project.id),inside = kept().all().slice(at + 1),end = inside.findIndex(({depth}) => depth <= project.depth);
    const projects = end < 0 ? inside.length : end;
    const goes = [count(projects,'project inside','projects inside'),contents && count(contents.instructions,'text of instructions','texts of instructions'),
      contents && count(contents.tasks,'task'),contents && count(contents.records,'record of the memory','records of the memory')].filter(Boolean);
    show('Delete '+project.name,`${goes.length ? `<p>This goes with it for good:</p><ul>${goes.map(text => `<li>${text}</li>`).join('')}</ul>` : '<p>It has no instructions, memory or tasks.</p>'}
      <p>Its files on the disk stay.${project.chats ? ` ${project.chats === 1 ? 'Its chat goes' : `Its ${project.chats} chats go`} to Settings → History.` : ''}</p>
      ${project.busy ? `<p>${count(project.busy,'chat')} ${project.busy === 1 ? 'has' : 'have'} work in progress, which stops.</p>` : ''}<p class="settings-error" role="alert"></p>
      <div class="actions"><button value="cancel">Cancel</button><button value="delete">${project.busy ? 'Stop and delete' : 'Delete project'}</button></div>`,async () => {
      const buttons = [...dialog.querySelectorAll('button')],alert = dialog.querySelector('[role=alert]'),yes = buttons.at(-1),name = yes.textContent;
      const lock = isBusy => {
        for (const button of buttons) button.disabled = isBusy;
        yes.textContent = isBusy ? 'Deleting…' : name;
      };
      alert.textContent = '';
      lock(true);
      try {
        if (!await kept().remove(project.id)) throw new Error('an agent in it did not stop.');
        dialog.close();
        paintProjects();
        focusRow(at,'remove');
        toast('Deleted '+project.name);
      } catch (error) {
        lock(false);
        paintProjects();
        alert.textContent = 'The project was not deleted: '+error.message;
        yes.focus();
      }
    });
    dialog.querySelector('[value=cancel]').focus();
  }
  // A deletion that began cannot stop.
  dialog.oncancel = event => {
    if (dialog.querySelector('button:disabled')) event.preventDefault();
  };
  $('projects').onclick = ({target}) => {
    const button = target.closest('button'),action = button?.dataset.do;
    if (!action) return;
    const {project:id} = button.closest('li').dataset,all = kept().all(),at = all.findIndex(item => item.id === id),item = all[at];
    // Another window took it.
    if (!item) return paint();
    if (action === 'open') {
      kept().open(id);
      paintProjects();
      focusRow(at,'open');
      return toast('Opened '+item.name);
    }
    button.disabled = true;
    askToRemove(item,at).catch(error => toast(error.message)).finally(() => {button.disabled = false});
  };
  function paint() {
    paintProjects();
    looks.show(sidebar().projectLook());
  }
  return {id:'projects',group:'Sidebar',name:'Projects',icon:'Folder',box,paint};
};
module.exports.css = `
#settings .settings-projects :is(p,h3,li,small,.minibtn) {font:var(--font-body)}
#settings .settings-projects h2 {font:var(--font-title)}
#settings .settings-projects h3 {font-weight:600}
#settings .settings-projects li {padding-left:calc(12px + var(--depth) * 20px)}
#settings .settings-projects .project-icon {flex:none;width:20px;height:20px}
#settings .settings-projects .named {display:grid;min-width:0}
#settings .settings-projects .named>* {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#settings .settings-projects :is(.named small,.kept) {color:var(--muted)}
`;
