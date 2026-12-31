// Which private projects a clown sees, in the settings of its chat. Projects that are not private are not here, because all
// agents see them.
const {check,create} = require('./dom');

module.exports = function addSight(circus, store, id) {
  const personal = check({text:'Personal memory',title:'What agents keep about you and about no project',change:isOpen => see(undefined,isOpen)});
  const own = create('small',{className:'clown-own',textContent:'It keeps notes of its own. Only you and this clown read them.'});
  const list = create('div',{className:'clown-projects'}),fault = create('small',{className:'is-bad',role:'alert'});
  const box = create('div',{className:'clown-sight'},personal,own,list,
    create('small',{textContent:'The clown gets no memory, chats and tasks from what is off. This is no sandbox: it can still open your files.'}),fault);
  const section = circus.addChatSettings({title:'What it sees',box,paint});
  let shown = '';
  async function see(project, isOpen) {
    fault.textContent = '';
    try {
      await store.see(id,project,isOpen);
    } catch (error) {
      fault.textContent = `This was not stored: ${error.message}`;
    }
    paint();
  }
  function drawProjects(projects) {
    // The same rows stay, and so does the focus.
    const next = JSON.stringify(projects.map(({id,name,depth}) => [id,name,depth]));
    if (next !== shown) list.replaceChildren(...projects.map(({id:project,name,depth}) => {
      const row = check({text:name,change:isOpen => see(project,isOpen)});
      row.style.setProperty('--depth',depth);
      return row;
    }));
    shown = next;
    for (const [n,{isOpen,around}] of projects.entries()) {
      const row = list.children[n];
      Object.assign(row.querySelector('input'),{checked:isOpen && !around,disabled:!!around});
      row.title = around ? `It is in ${around}, which is off` : 'The memory, the chats and the tasks of this project';
    }
  }
  function paint() {
    const sight = store.sight(id);
    if (!sight) return;
    personal.querySelector('input').checked = sight.personal;
    own.hidden = sight.personal;
    drawProjects(sight.projects);
    section.place();
  }
  paint();
  return {paint};
};
