// The list of the tasks of a project, in groups by status, and what a chat without a task shows in place of it. A clown sees
// the tasks of all projects, in groups by project.
const {createCard} = require('cards');
const {STATUSES,PRIORITIES,countOf,dayOf} = require('tasks/words');
const drawSteps = require('tasks/steps');
const esc = text => String(text).replace(/[&<>"]/g,sign => `&#${sign.charCodeAt()};`);
const EMPTY = {working:'No chat works on a task.',next:'Nothing is planned.',backlog:'The backlog is empty.',done:'Nothing is done yet.'};
const OPEN_FIRST = ['working','next'],ORDER = Object.keys(STATUSES),RANKS = Object.keys(PRIORITIES);

module.exports = function createTaskList({page,ui,client,chat,tasks,ownSteps,holderOf,needs,openTask,rowMenu,show}) {
  const {icon} = needs;
  const nodeOf = html => Object.assign(document.createElement('template'),{innerHTML:html}).content.firstElementChild;
  const isOpen = task => client().isOpen(task);

  function noteOf(task) {
    if (!isOpen(task)) return dayOf(task.changed);
    if (task.status !== 'working' && task.waits_for?.length) return 'After ' + task.waits_for.join(', ');
    return task.steps[1] ? task.steps.join(' of ') : '';
  }
  /** look: the icon that tells how the rows of the group differ. */
  function rowOf(task, look = PRIORITIES[task.priority].icon) {
    const {number,title} = task,note = noteOf(task),facts = [STATUSES[task.status].name,PRIORITIES[task.priority].name + ' priority',note];
    const row = nodeOf(`<button type="button" class="view-row${isOpen(task) ? '' : ' off'}" data-key="row-${number}" title="${esc(number + ' ' + title + '\n' + facts.filter(Boolean).join(' · '))}">
      ${icon(look)}<span><span class="num">${number}</span>${esc(title)}</span><small>${esc(note)}</small></button>`);
    row.onclick = () => openTask(number);
    row.oncontextmenu = event => {
      event.preventDefault();
      const {left,bottom} = row.getBoundingClientRect();
      rowMenu(task,event.clientX ? {x:event.clientX,y:event.clientY} : {x:left + 12,y:bottom},row);
    };
    const holder = holderOf(task);
    if (!holder) return row;
    // Two buttons in one line: the task, and the chat that works on it.
    const line = nodeOf('<div class="task-line"></div>');
    const agent = nodeOf(`<button type="button" class="minibtn task-agent" data-key="agent-${number}" title="${esc(holder.isHere ? 'This chat works on it' : holder.open ? 'Go to the chat ' + holder.name : holder.name + ' works on it, and this window does not show it')}">${holder.icon}<span>${esc(holder.isHere ? 'This chat' : holder.name)}</span></button>`);
    agent.disabled = !holder.isHere && !holder.open;
    agent.onclick = () => holder.isHere ? show() : holder.open();
    line.append(row,agent);
    return line;
  }
  function group({key,name,look,isOpened,rows,empty}) {
    const card = createCard({name,lead:nodeOf(icon(look)),isCarrier:true,open:ui.folds.get(key) ?? isOpened,toggled:isOpen => ui.folds.set(key,isOpen)});
    card.element.querySelector('summary').dataset.key = key;
    card.note(rows.length ? String(rows.length) : '');
    card.body.append(...rows.length ? rows : [nodeOf(`<p class="card-empty">${empty}</p>`)]);
    return card.element;
  }
  // The newest of the finished tasks comes first.
  const inOrder = all => all.toSorted((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status)
    || (isOpen(a) ? RANKS.indexOf(a.priority) - RANKS.indexOf(b.priority) : b.changed.localeCompare(a.changed)));
  const byStatus = all => ['working','next','backlog','done'].map(status => group({key:'group-' + status,name:STATUSES[status].name,look:STATUSES[status].icon,
    isOpened:OPEN_FIRST.includes(status),empty:EMPTY[status],
    rows:all.filter(task => task.status === status || status === 'done' && task.status === 'canceled').map(task => rowOf(task,task.status === 'canceled' ? 'stepOff' : undefined))}));
  /** The status is on the row, because the group is the project. The finished tasks of all projects have one group. */
  function byProject(all) {
    const projects = Map.groupBy(all.filter(isOpen),({project_id:id}) => id ?? ''),done = all.filter(task => !isOpen(task));
    const names = [...projects].map(([id,own]) => ({id,name:id ? own[0].project : 'No project',own})).sort((a, b) => !a.id - !b.id || a.name.localeCompare(b.name));
    return [...names.map(({id,name,own}) => group({key:'project-' + id,name,look:id ? 'folder' : 'todo',isOpened:true,rows:own.map(task => rowOf(task,STATUSES[task.status].icon))})),
      ...done.length ? [group({key:'group-done',name:STATUSES.done.name,look:'done',isOpened:false,rows:done.map(task => rowOf(task,STATUSES[task.status].icon))})] : []];
  }
  // A chat can plan its work without a task.
  function ownCard() {
    const own = ownSteps();
    if (!own.length) return [];
    const card = createCard({name:'To-do of this chat',lead:nodeOf(icon('todo')),open:ui.folds.get('own') ?? true,toggled:isOpen => ui.folds.set('own',isOpen)});
    card.element.querySelector('summary').dataset.key = 'own';
    card.note(countOf(own));
    card.body.append(drawSteps(own,icon,ui.folds));
    return [card.element];
  }
  page.addEventListener('keydown',event => {
    if (!event.target.matches('.view-row,summary') || !['ArrowUp','ArrowDown'].includes(event.key)) return;
    const all = [...page.querySelectorAll('summary,.view-row')].filter(row => row.checkVisibility());
    event.preventDefault();
    all[all.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1)]?.focus();
  });
  const empty = words => nodeOf(`<div class="tasks-empty"><p>${words}</p></div>`);
  return {
    /** The view of a chat without a task. */
    drawOwn() {
      page.replaceChildren(empty('This chat has no task. It shows here when the agent takes one.'),...ownCard());
    },
    draw() {
      const {projectName,isFar,isClown} = chat(),all = inOrder(tasks());
      const none = isFar ? 'This machine has no tasks yet.' : isClown ? 'No project has tasks yet.' : projectName ? esc(projectName) + ' has no tasks yet.' : 'There are no tasks without a project.';
      page.replaceChildren(...!all.length ? [empty(none + ' Ask an agent to make one.')] : isClown ? byProject(all) : byStatus(all));
    }
  };
};
