// The list of the tasks of a project, in the groups that the user chose, and what a chat without a task shows in place of
// it. A clown sees the tasks of all projects, first in groups by project.
const {createCard} = require('cards');
const {STATUSES,PRIORITIES,countOf,dayOf} = require('tasks/words');
const {createDone} = require('plan/done');
const {arrow,foldRow} = require('tasks/fold-row');
const createPeek = require('tasks/peek');
const {gotoButton} = require('goto-button');
const drawSteps = require('tasks/steps');
const {progressCell} = require('tasks/progress');
const {chatButton,chatLine} = require('chat-button');
const esc = text => String(text).replace(/[&<>"]/g,sign => `&#${sign.charCodeAt()};`);
const EMPTY = {working:'No chat works on a task.',next:'Nothing is planned.',backlog:'The backlog is empty.',done:'Nothing is done yet.'};
const OPEN_FIRST = ['working','next'],ORDER = Object.keys(STATUSES),RANKS = Object.keys(PRIORITIES);

module.exports = function createTaskList({page,filter,ui,client,chat,tasks,ownSteps,holderOf,needs,openTask,rowMenu,show}) {
  const {icon} = needs,peekOf = createPeek({client,needs,ui});
  const nodeOf = html => Object.assign(document.createElement('template'),{innerHTML:html}).content.firstElementChild;
  const isOpen = task => client().isOpen(task);

  /** What the row tells next to its progress. */
  function noteOf(task) {
    if (task.parts) return '';
    if (!isOpen(task)) return dayOf(task.changed);
    return task.status !== 'working' && task.waits_for?.length ? 'After ' + task.waits_for.join(', ') : '';
  }
  /**
   * look: the icon that tells how the rows of the group differ. isFlat: an epic is not above its tasks, so each one names it.
   * link: how a task on a page belongs to the task of that page.
   */
  function rowOf(task, look = PRIORITIES[task.priority].icon, {isFlat = false,link} = {}) {
    const {number,title,parts,parent} = task,isInEpic = isFlat && !!parent,note = link ?? (isInEpic ? parent.title : noteOf(task));
    const counts = parts ?? (isOpen(task) && task.steps?.[1] ? task.steps : undefined),count = counts?.join(' of ');
    const facts = [STATUSES[task.status].name,task.priority && PRIORITIES[task.priority].name + ' priority',isInEpic && !link ? 'Epic: ' + note : note,parts ? `Epic, ${count} tasks done` : count && count + ' steps done'];
    // A text without a progress takes the place of it.
    const progress = counts || !note ? progressCell(counts,icon,!!parts) : '';
    const row = nodeOf(`<button type="button" class="view-row task-row${isOpen(task) ? '' : ' off'}" data-key="${link ? 'link' : 'row'}-${number}" title="${esc(number + ' ' + title + '\n' + facts.filter(Boolean).join(' · '))}">
      ${icon(look)}<span class="task-label"><span><span class="num">${number}</span>${esc(title)}</span>${arrow}</span>${note ? `<small>${isInEpic && !link ? icon('epic') : ''}<span>${esc(note)}</span></small>` : ''}${progress}</button>`);
    row.oncontextmenu = event => {
      event.preventDefault();
      const {left,bottom} = row.getBoundingClientRect();
      rowMenu(task,event.clientX ? {x:event.clientX,y:event.clientY} : {x:left + 12,y:bottom},row);
    };
    const holder = holderOf(task);
    return chatLine(row,holder && chatButton(holder,{press:() => show(),key:'agent-' + number}),gotoButton('Open the task ' + number,() => openTask(number),(link ? 'open-link-' : 'open-') + number));
  }
  /** The row of a task that unfolds: an epic shows its tasks, and each other one what it is about. */
  function taskOf(task, look, options = {}) {
    const {number,parts,status} = task,key = (options.link ? 'link-' : 'fold-') + number;
    // In a flat list the epic has all its tasks, also those that the filter does not find.
    const tree = options.tree ?? (parts && treeOf(inOrder(tasks()))),isEpic = !!tree?.below.has(number);
    return foldRow(ui.folds,rowOf(task,look,options),{key,isOpen:!!options.tree && isEpic && status === 'working',what:isEpic ? 'its tasks' : 'what it is about',
      fill:() => isEpic ? partsOf(number,tree,key) : [peekOf(number)]});
  }
  /** The open parts of an epic, and the finished ones in one line. */
  const partsOf = (number, tree, key) => withDone(tree.below.get(number) ?? [],tree,key);
  function withDone(all, tree, key) {
    const rowOfTask = task => tree.draw(task,STATUSES[task.status].icon),done = all.filter(task => !isOpen(task)),open = all.filter(isOpen).map(rowOfTask);
    if (!done.length) return open;
    const rows = nodeOf('<div class="epic-done"></div>'),fill = () => {if (!rows.children.length) rows.append(...done.map(rowOfTask))};
    const isShown = ui.folds.get(key + '-done') ?? false,fold = createDone({icon:icon('done'),open:isShown,toggled(isOpen) {
      ui.folds.set(key + '-done',isOpen);
      if (isOpen) fill();
    }});
    fold.element.querySelector('summary').dataset.key = key + '-done';
    fold.show(done.length);
    if (isShown) fill();
    fold.element.append(rows);
    return [...open,fold.element];
  }
  /** Without a filter the parts stand only below their epic. An open part of a finished epic stands by itself, or nobody sees it. */
  function treeOf(all) {
    const known = new Map(all.map(task => [task.number,task]));
    const inEpic = all.filter(task => task.parent && known.has(task.parent.number) && (isOpen(known.get(task.parent.number)) || !isOpen(task)));
    const below = Map.groupBy(inEpic,({parent}) => parent.number),inside = new Set(inEpic);
    const tree = {below,tops:all.filter(task => !inside.has(task)),draw:(task, look) => taskOf(task,look,{tree})};
    return tree;
  }
  function group({key,name,look,isOpened,tasks,rowOfTask,empty}) {
    // What a filter found is open, and the folds from before come back with all tasks.
    const place = filter.isActive() ? 'found ' + key : key,isShown = ui.folds.get(place) ?? isOpened;
    // Most tasks are finished, so a closed group makes its rows only when it opens.
    const fill = () => {
      if (!card.body.children.length) card.body.append(...tasks.length ? tasks.map(rowOfTask) : [nodeOf(`<p class="card-empty">${empty}</p>`)]);
    };
    const card = createCard({name,lead:nodeOf(icon(look)),isCarrier:true,open:isShown,toggled(isOpen) {
      ui.folds.set(place,isOpen);
      if (isOpen) fill();
    }});
    card.element.querySelector('summary').dataset.key = key;
    card.note(tasks.length ? String(tasks.length) : '');
    if (isShown) fill();
    return card.element;
  }
  // The newest of the finished tasks comes first.
  const inOrder = all => all.toSorted((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status)
    || (isOpen(a) ? RANKS.indexOf(a.priority) - RANKS.indexOf(b.priority) : b.changed.localeCompare(a.changed)));
  const flat = {draw:(task, look) => taskOf(task,look,{isFlat:true})};
  /** place: the milestone whose page has the groups. */
  function byStatus(all, place) {
    const tree = filter.isActive() && !place ? {...flat,tops:all} : treeOf(all),isWhole = !place && !filter.isActive();
    return ['working','next','backlog','done'].map(status => ({status,own:tree.tops.filter(task => task.status === status || status === 'done' && task.status === 'canceled')}))
    .filter(({own}) => own.length || isWhole)
    .map(({status,own}) => group({key:(place ? place + ' ' : '') + 'group-' + status,name:STATUSES[status].name,look:STATUSES[status].icon,isOpened:!place && filter.isActive() || OPEN_FIRST.includes(status),empty:EMPTY[status],
      tasks:own,rowOfTask:task => tree.draw(task,task.status === 'canceled' ? 'stepOff' : undefined)}));
  }
  const GROUPS = {
    project:{of:({project_id:id}) => id ?? '',name:(id, [{project}]) => id ? project : 'No project',look:id => id ? 'folder' : 'todo'},
    // Two projects can have milestones with the same name.
    milestone:{of:({milestone,milestone_id:id}) => id ?? milestone ?? '',look:id => id ? 'flag' : 'task',rank:id => client().milestones().findIndex(one => one.id === id),
      name:(id, [{milestone,project}]) => id ? milestone + (chat().isClown && project ? ' · ' + project : '') : 'No milestone'},
    priority:{of:({priority}) => priority,name:id => PRIORITIES[id].name,look:id => PRIORITIES[id].icon,rank:id => RANKS.indexOf(id)}
  };
  /** The status is on the row, because the group is another thing. All finished tasks have one group. */
  function byKind(kind, all) {
    const {of,name,look,rank = () => 0} = GROUPS[kind],done = all.filter(task => !isOpen(task)),rowOfTask = task => taskOf(task,STATUSES[task.status].icon,{isFlat:true});
    const groups = [...Map.groupBy(all.filter(isOpen),of)].map(([id,own]) => ({id,name:name(id,own),own}))
      .sort((a, b) => !a.id - !b.id || rank(a.id) - rank(b.id) || a.name.localeCompare(b.name,'en',{numeric:true}));
    return [...groups.map(({id,name,own}) => group({key:kind + '-' + id,name,look:look(id),isOpened:true,tasks:own,rowOfTask})),
      ...done.length ? [group({key:'group-done',name:STATUSES.done.name,look:'done',isOpened:filter.isActive() && !groups.length,tasks:done,rowOfTask})] : []];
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
  /** Words with one button below them. */
  function drawWithButton(words, name, title, run) {
    const box = empty(words),button = Object.assign(document.createElement('button'),{type:'button',className:'minibtn',textContent:name,title,onclick:run});
    button.dataset.key = 'again';
    box.append(button);
    page.replaceChildren(box);
  }
  const drawNoneLeft = ({reset}) => drawWithButton('No task fits the filter.','Show all tasks','Remove the words and all filters',reset);
  return {
    empty,drawNoneLeft,
    drawFault:words => drawWithButton(esc(words),'Try again','Read the tasks again',client().read),
    /** A task that belongs to the one on the page. */
    linkOf:(task, link) => taskOf(task,STATUSES[task.status].icon,{link}),
    /** Tasks below the row of a milestone. key: of its fold. */
    rowsOf(all, key) {
      const tree = treeOf(inOrder(all));
      return withDone(tree.tops,tree,key);
    },
    /** The tasks of one milestone. */
    groupsOf:(all, place) => byStatus(inOrder(all),place),
    /** The parts of an epic on its page. all: also the other tasks, because an epic can be in another one. */
    partsOf:(all, number) => partsOf(number,{...treeOf(inOrder(all)),below:Map.groupBy(inOrder(all).filter(({parent}) => parent),({parent}) => parent.number)},'page-' + number),
    /** The view of a chat without a task. */
    drawOwn() {
      page.replaceChildren(empty('This chat has no task. It shows here when the agent takes one.'),...ownCard());
    },
    draw() {
      const {projectName,isFar,isClown} = chat(),all = inOrder(tasks());
      const none = isFar ? 'This machine has no tasks yet.' : isClown ? 'No project has tasks yet.' : projectName ? esc(projectName) + ' has no tasks yet.' : 'There are no tasks without a project.';
      if (!all.length) return page.replaceChildren(empty(none + ' Ask an agent to make one.'));
      const left = filter.apply(all),kind = filter.group();
      if (left.length) return page.replaceChildren(...kind === 'status' ? byStatus(left) : byKind(kind,left));
      drawNoneLeft(filter);
    }
  };
};
