// The milestones of a project: an overview with the progress of each one, and a page for one with its description and its tasks.
const {createCard} = require('cards');
const {createBreadcrumbs} = require('breadcrumbs');
const {dayOf,plainOf} = require('tasks/words');
const {progressBar} = require('tasks/progress');
const {arrow,foldRow} = require('tasks/fold-row');
const {chatLine} = require('chat-button');
const {gotoButton} = require('goto-button');
const esc = text => String(text).replace(/[&<>"]/g,sign => `&#${sign.charCodeAt()};`);
const nodeOf = html => Object.assign(document.createElement('template'),{innerHTML:html}).content.firstElementChild;
const STATES = {working:{name:'In progress',icon:'stepNow'},planned:{name:'Planned',icon:'stepNext'},finished:{name:'Finished',icon:'done'}};
/** An open milestone is in progress as soon as something in it is done or in work. */
const stateOf = ({state,tasks:[done],working}) => state === 'finished' ? 'finished' : done || working ? 'working' : 'planned';
const isLate = ({state,date}) => state !== 'finished' && !!date && new Date(date + 'T23:59:59') < new Date();
const dateOf = milestone => milestone.state === 'finished' ? milestone.finished ? 'Finished ' + dayOf(milestone.finished) : ''
  : milestone.date ? (isLate(milestone) ? 'Was due ' : 'Due ') + dayOf(milestone.date + 'T12:00') : '';

const countLine = milestone => {
  const {tasks:[done,all],working} = milestone;
  return `<span class="milestone-count">${progressBar(milestone)}<span>${all ? done + ' of ' + all + ' done' : 'No tasks yet'}</span>${working ? `<span>${working} in progress</span>` : ''}</span>`;
};

module.exports = function createMilestones({page,filter,ui,client,chat,tasks,milestones,needs,list,openMilestone,nameOfPlace,show,back}) {
  const {icon} = needs;
  function rowOf(milestone) {
    const {id,name,description,project} = milestone;
    // A clown sees those of all projects.
    const date = [(chat().isClown || chat().isFar) && project,dateOf(milestone)].filter(Boolean).join(' · ');
    const row = nodeOf(`<button type="button" class="view-row milestone-row" data-key="milestone-${id}" title="${esc(name)}">${icon('flag')}
      <span class="milestone-name">${esc(name)}${arrow}</span><small${isLate(milestone) ? ' class="is-late"' : ''}>${esc(date)}</small>
      ${description ? `<span class="milestone-words">${esc(plainOf(description))}</span>` : ''}
      ${countLine(milestone)}</button>`);
    return unfolding(row,'Open the milestone ' + name,() => openMilestone(id),tasks().filter(({milestone_id:own}) => own === id));
  }
  /** A press shows the tasks below the row, and the button goes to its page. */
  function unfolding(row, where, open, own) {
    const {key} = row.dataset;
    return foldRow(ui.folds,chatLine(row,undefined,gotoButton(where,open,'open-' + key)),{key:'in-' + key,what:'its tasks',
      fill:() => own.length ? list.rowsOf(own,'in-' + key) : [nodeOf('<p class="card-empty">This milestone has no tasks yet.</p>')]});
  }
  function group(state, own) {
    const key = 'milestones-' + state,card = createCard({name:STATES[state].name,lead:nodeOf(icon(STATES[state].icon)),isCarrier:true,
      open:ui.folds.get(key) ?? state !== 'finished',toggled:isOpen => ui.folds.set(key,isOpen)});
    card.element.querySelector('summary').dataset.key = key;
    card.note(String(own.length));
    card.body.append(...own.map(rowOf));
    return card.element;
  }
  /** The tasks that belong to no milestone stand below, because nobody looks for them otherwise. */
  function looseRow() {
    const own = tasks().filter(task => !task.milestone && client().isOpen(task));
    if (!own.length) return [];
    const row = nodeOf(`<button type="button" class="view-row" data-key="loose">${icon('task')}<span>Without a milestone${arrow}</span><small>${own.length} open</small></button>`);
    return [unfolding(row,'Open them in All tasks',() => {
      filter.only({milestone:[''],status:['working','next','backlog']});
      show('all');
    },own)];
  }
  function top(milestone) {
    const {name} = milestone,state = STATES[stateOf(milestone)],date = dateOf(milestone);
    const box = nodeOf('<div class="task-top"></div>');
    box.innerHTML = `<div class="task-title" role="heading" aria-level="2">${esc(name)}</div>
      <div class="task-signs"><span>${icon('flag')}Milestone</span><span>${icon(state.icon)}${state.name}</span>${date ? `<span${isLate(milestone) ? ' class="is-late"' : ''}>${icon('calendar')}${esc(date)}</span>` : ''}</div>
      ${countLine(milestone)}`;
    const from = ui.trail.length ? nameOfPlace(ui.trail.at(-1)) : 'Milestones',place = nodeOf('<div class="task-place"></div>');
    const button = nodeOf(`<button type="button" class="minibtn" data-key="back" title="Back to ${esc(from)} (Esc)">${require('back-icon')}<span>${esc(from)}</span></button>`);
    button.onclick = () => ui.trail.length ? back() : show('milestones');
    place.append(button);
    box.prepend(place);
    return box;
  }
  function wordsCard({id,description}) {
    if (!description.trim()) return [];
    const key = 'milestone-words',card = createCard({name:'Description',lead:nodeOf(icon('document')),open:ui.folds.get(key) ?? true,toggled:isOpen => ui.folds.set(key,isOpen)});
    card.element.querySelector('summary').dataset.key = key;
    card.element.classList.add('task-words');
    card.note(plainOf(description));
    const box = nodeOf('<div class="task-text"></div>');
    box.append(needs.markdown(description));
    card.body.append(box);
    return [card.element];
  }
  const empty = words => nodeOf(`<div class="tasks-empty"><p>${words}</p></div>`);
  return {
    drawAll() {
      const all = milestones(),{projectName} = chat(),byState = Object.groupBy(all,stateOf);
      const none = `${projectName ? esc(projectName) + ' has' : 'There are'} no milestones yet. Ask an agent to make one.`;
      page.replaceChildren(...all.length ? Object.keys(STATES).filter(state => byState[state]).map(state => group(state,byState[state])) : [empty(none)],...looseRow());
    },
    draw(milestone) {
      const own = tasks().filter(({milestone_id:id}) => id === milestone.id);
      page.replaceChildren(top(milestone),...wordsCard(milestone),...own.length ? list.groupsOf(own,milestone.id) : [empty('This milestone has no tasks yet. Ask an agent to add some.')]);
    }
  };
};

/** The way from a task up to its epic and its milestone. */
module.exports.wayUp = ({Pop,icon,openMilestone,openTask}) => {
  const crumbs = createBreadcrumbs({Pop,leads:true});
  new ResizeObserver(() => crumbs.fit()).observe(crumbs.element);
  return {element:crumbs.element,fit:crumbs.fit,show(task) {
    const {milestone,milestone_id:id,parent} = task;
    crumbs.show([...id ? [{name:milestone,icon:icon('flag'),title:'Milestone: ' + milestone,open:() => openMilestone(id)}] : [],
      ...parent ? [{name:parent.title,icon:icon('epic'),title:`Epic: ${parent.title} (${parent.number})`,open:() => openTask(parent.number)}] : []]);
  }};
};
