// For which projects the user sets the records of the memory: for all, or for one with its own choice.
const {create} = require('memory/dom');
const pickValue = require('settings/pick');

const ALL = 'All projects',MANY = 8;

/** The projects around this one, the nearest first. projects: in the order of the sidebar, with their depth. */
function around(projects, place) {
  const found = [];
  let at = projects.findIndex(project => project.place === place),depth = projects[at]?.depth;
  while (--at >= 0) if (projects[at].depth < depth) {
    found.push(projects[at]);
    depth = projects[at].depth;
  }
  return found;
}
/**
 * What counts for the chats in a project, or in no project: {chosen, rules, isOwn, from}. from: the project around it that has this
 * choice. told: the answer of Circus Core.
 */
function choiceFor(told, projects, place) {
  const own = told.projects?.[place];
  if (!place || own) return {...own ?? told,isOwn:true};
  const from = around(projects,place).find(project => told.projects?.[project.place]);
  return {...from ? told.projects[from.place] : told,isOwn:false,from};
}

/** projects(): those of this computer. changed(): another one is chosen. own(place, isOwn): gives it its own choice or takes it away. */
function createRecallScope({projects,Pop,esc,changed,own}) {
  const box = create('div',{className:'settings-card recall-scope'});
  box.innerHTML = `<div class="settings-row"><span id="recallScope">For</span><div><button type="button" class="minibtn settings-pick" aria-labelledby="recallScope" title="The projects that these settings are for"></button></div></div>
    <label class="settings-switch"><input type="checkbox"><span class="settings-what"><span></span><small></small></span></label>`;
  const pick = box.querySelector('.settings-pick'),power = box.querySelector('.settings-switch'),[name,note] = power.querySelectorAll('.settings-what>*');
  let told,place;
  const chosen = () => projects().find(project => project.place === place);
  function draw(now) {
    told = now;
    const all = projects(),project = chosen();
    // Deleted meanwhile.
    if (!project) place = undefined;
    box.hidden = !told.rules || !all.length;
    pick.innerHTML = pickValue(esc(project?.name ?? ALL),[ALL,...all.map(({name}) => name)].map(esc));
    power.hidden = !project;
    if (!project) return;
    const {isOwn,from} = choiceFor(told,all,place);
    power.firstElementChild.checked = isOwn;
    name.textContent = 'Own choice for ' + project.name;
    note.textContent = isOwn ? 'It counts for the projects in it too. Changes for all projects do not reach it.' : `Its agents get records as ${from ? `in ${from.name}` : 'in all projects'}.`;
  }
  const choose = next => {
    place = next;
    changed();
  };
  pick.onclick = () => {
    const all = projects();
    Pop.open({anchor:pick,width:260,filter:all.length > MANY,onPick:item => item.run(),items:[{name:ALL,current:!place,run:() => choose()},...all.map(project => ({
      name:project.name,current:project.place === place,run:() => choose(project.place),
      desc:[project.depth && 'In ' + around(all,project.place)[0].name,told.projects[project.place] && 'Own choice'].filter(Boolean).join(' · ') || undefined
    }))]});
  };
  power.onchange = ({target}) => own(place,target.checked);
  return {box,draw,place:() => place};
}
module.exports = Object.assign(createRecallScope,{choiceFor,around});
