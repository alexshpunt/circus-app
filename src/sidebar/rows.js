const tree = $('#tree'),list = $('#list'),shelf = $('#shelf');
const nav = $('nav');
const head = $('.sidebar-head');
const text = (kind, name) => `<span class="${kind}">${esc(name)}</span>`;
function action(kind, label) {
  return `<button class="icon-button" data-action="${kind}" title="${esc(label)}" aria-label="${esc(label)}">${icon(kind)}</button>`;
}
function primary(content, title, attrs='') {
  return `<button class="primary" data-action="open" title="${esc(title)}" ${attrs}>${content}</button>`;
}
function creationLabel(label,parent) {
  return parent === state.root ? label : label+' in '+parent.name;
}
function creationActions(parent) {
  if (isClownsRow(parent)) return createClownButton();
  // The others are in the menu of the project, see project-edit.js.
  if (isPhone && parent !== state.root) return action('chat',creationLabel('New chat',parent));
  return action('tab',creationLabel('New tab',parent))
    + action('project',creationLabel('New project',parent))
    + action('chat',creationLabel('New chat',parent));
}
const markerOf = item => item.terminal ? terminalIcon() : isClownsRow(item) ? `<span class="project-icon">${actionIcon('clown')}</span>` : item.type === 'group' ? projectIcon(projectAppearance(item)) : chatIcon(item);
const rowLabel = item => markerOf(item) + text('name',item.name);
function topicRow(item,{fold = ''} = {}) {
  const current = item === state.selected;
  const {classes,word,title} = rowState(item);
  return `<div class="row ${[...topicKinds(item),classes].filter(Boolean).join(' ')}" data-id="${item.id}" style="${chatFill(item)}">
    ${light}${primary(rowLabel(item) + placeLabel(item) + (fold ? '' : word), title, current ? 'aria-current="true"' : '')}${fold && fold+word}${hushButton(item)}
    ${rowAction(item)}
  </div>`;
}
function groupRow(item) {
  const {classes,word,title} = groupState(item);
  // In the archive a press brings the project back, so there it does not open.
  const [arrow,fold,create] = item.parked ? ['','',''] : [chevron(),`aria-expanded="${item.expanded}"`,isHidden(item) ? '' : creationActions(item)];
  return `<div class="row group ${classes}" data-id="${item.id}">
    ${light}${primary(rowLabel(item)+arrow+word,title,fold)}
    ${create}${rowAction(item)}
  </div>`;
}
// The projects and chats that have a row of their own in a project. A helper without its owner is one of them.
const rowsIn = parent => parent.children.flatMap(child => child.type === 'topic' ? [child,...chatsOf(child)].filter(standsAlone) : child);
function visibleChildren(parent) {
  if (isClownsRow(parent)) return parent.children;
  return rowsIn(parent).filter(child => !staysInPanel(child) && (isFleeting(child) ? child === state.selected || workspace.open(child.id) : !child.parked && (!child.hidden || isHidden(parent))));
}
function entry(item) {
  if (item.type === 'topic') {
    return crewSize(item) ? ownerEntry(item) : `<div class="entry">${topicRow(item)}</div>`;
  }
  const children = visibleChildren(item);
  const empty = `<div class="empty">${hiddenIn(item).length ? 'All in this project is hidden' : 'Empty project'}</div>`;
  const body = item.expanded && !item.parked
    ? `<div class="children">${children.map(entry).join('') + archiveSection(item) || empty}</div>`
    : '';
  const isLined = showsCrew(item);
  return `<div class="entry project${isLined ? ' lined' : ''}" ${projectStyle(projectAppearance(item))}>${groupRow(item)}${isLined ? crewLine(item) : body}</div>`;
}
// Each project keeps the chats that were closed in it, and the top level has an archive of its own.
function archiveSection(parent) {
  const closed = archived(parent);
  if (!closed.length) return '';
  const {id,name} = archiveRow(parent),open = !!parent.archiveOpen;
  const place = parent === state.root ? '' : parent.name,title = 'Show or hide archived chats'+(place && ' in '+place);
  return `<div class="entry"><div class="row history" data-id="${id}">${primary(icon('history')+text('name',name)+chevron(),title,`aria-expanded="${open}"`)}
    ${action('delete','Empty the archive'+(place && ' of '+place))}</div>
    ${open ? `<div class="children">${closed.map(entry).join('')}</div>` : ''}</div>`;
}
function focusItem(item, action='open') {
  if (item === state.root && action === 'open') action = 'project';
  if (item?.type === 'topic') {
    const project = rowProjectOf(item);
    // A clown of the panel has its row there, so a folded project does not stand for it.
    const folded = isInPanel(item) ? undefined : ancestors(item).find(x => x.type !== 'topic' && !x.expanded),icon = folded && iconIn(folded,item);
    if (icon) return icon.focus();
    item = folded ?? (item.parked && !project.archiveOpen ? archiveRow(project) : item);
  }
  const find = (id, kind) => nav.querySelector(`.row[data-id="${id}"] [data-action="${kind}"],.dot[data-id="${id}"],.sidebar-head[data-id="${id}"] [data-action="${kind}"]`);
  let button = find(item?.id,action);
  // A folded chat shows only the next level of its helpers, and only those that fit.
  for (let chat = item; !button && chat?.type === 'topic' && (chat = ownerOf(chat));) button = find(chat.id,'open');
  if (!button) return;
  button.focus({preventScroll:true});
  button.scrollIntoView({block:'nearest'});
}
function render(focus, action) {
  if (drag) finishDrag(false);
  bringOutActive();
  operation();
  const scroll = list.scrollTop;
  const left = list.scrollLeft;
  keepRename(() => {
    list.innerHTML = visibleChildren(state.root).map(entry).join('') + archiveSection(state.root);
    drawShelf();
    drawClowns();
  });
  patchFolded();
  list.scrollTop = scroll;
  list.scrollLeft = left;
  if (focus) focusItem(focus,action);
  showAgents();
  if (displayed) shell.current()?.demo?.find?.archived(!!displayed.parked);
  if (nav.classList.contains('finding')) drawFound();
  listChats();
}
function toggle(item,action) {
  if (item.opens) item.parent[item.opens] = !item.parent[item.opens];
  else if (item.type === 'history') item.parent.archiveOpen = !item.parent.archiveOpen;
  else item.expanded = !item.expanded;
  render(item,action);
  const row = nav.querySelector(`.row[data-id="${item.id}"]`);
  if (row) reveal(row,row.querySelector('[aria-expanded=true]') ? row.parentElement : row);
}
function rowItem(button) {
  const id = button.closest('[data-id]')?.dataset.id;
  if (id === 'hidden:') return shelfRow();
  if (id === 'clowns:') return clownsRow();
  if (id?.startsWith('around:')) return aroundRow(get(id.slice(7)));
  if (id?.startsWith('terminal:')) return terminalRowOf(id);
  return id?.startsWith('past:') ? archiveRow(get(id.slice(5))) : get(id);
}
nav.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const item = rowItem(button);
  if (item?.terminal) return button.dataset.action === 'end' ? endTerminal(item) : showTerminal(item);
  switch(button.dataset.action) {
    case 'open':
      if (item.type === 'topic') return requestTopic(item);
      return isArchivedProject(item) ? restoreProject(item) : toggle(item);
    case 'open-icon': return openIcon(item);
    case 'fold': return toggle(item,item.type === 'topic' ? 'fold' : 'open');
    case 'show': return item.type === 'history' ? showAllIn(item.parent) : show(item);
    case 'park': return item.type === 'group' ? askToCloseProject(item) : dismissChat(item);
    case 'clown': return createClown();
    case 'delete':
      if (item.type === 'history') return askToEmpty(item.parent);
      return askToDelete(item);
    case 'hush': return activities.get(item.id)?.stop.run();
    case 'undo': return undoMove();
    case 'chat': return startChat(item);
    case 'project': return createProject(item);
    case 'tab': return openNewTab(item);
  }
});
nav.addEventListener('keydown', event => {
  if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
  const items = [...tree.querySelectorAll('.primary')];
  if (head.contains(event.target) && event.key === 'ArrowDown') {
    event.preventDefault();
    return items[0]?.focus();
  }
  const index = items.indexOf(event.target);
  if (index < 0) return;
  const item = rowItem(event.target);
  const step = Math.max(1,Math.floor(list.clientHeight/50));
  const positions = {ArrowUp:index-1, ArrowDown:index+1, Home:0,End:items.length-1,PageUp:index-step,PageDown:index+step};
  if (event.key in positions) {
    event.preventDefault();
    if (event.key === 'ArrowUp' && index === 0) return focusItem(state.root);
    items[Math.min(items.length-1,Math.max(0,positions[event.key]))].focus();
  } else if (['ArrowLeft','ArrowRight'].includes(event.key)) {
    event.preventDefault();
    const right = event.key === 'ArrowRight';
    const folds = event.target.closest('.row').querySelector('[aria-expanded]');
    if (folds && right !== (folds.getAttribute('aria-expanded') === 'true')) return toggle(item);
    const entry = event.target.closest('.entry');
    if (right) entry?.querySelector(':scope > .children .primary')?.focus();
    else if ([list,shelf,clownBox].includes(entry?.parentElement)) focusItem(state.root);
    else entry?.parentElement.closest('.entry')?.querySelector('.primary').focus();
  }
});
