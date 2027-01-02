// The user puts a project or a chat out of the way for some time. Hide is only a mark on the row, so its place in the tree stays.
// The block Hidden at the bottom, above Settings, draws the same tree with only what is hidden and the projects around it.
// The mark of a helper counts only while it stands alone: with its owner in the tree it goes where the owner goes.
const isHidden = item => !!item.hidden && standsAlone(item) || ancestors(item).some(place => place.type !== 'topic' && place.hidden);
const holdsHidden = item => !item.parked && (item.hidden || item.type !== 'topic' && hiddenIn(item).length > 0);
const hiddenIn = place => rowsIn(place).filter(holdsHidden);
// A helper goes with its owner, so only a row of its own can hide and come back.
const canShow = item => isHidden(item) && !item.parked && standsAlone(item);
const runningIn = chat => windows.get(chat)?.demo?.terminals().filter(({isRunning}) => isRunning) ?? [];
// What an agent runs in the background can also be a tool or a subagent. Nothing if nothing runs.
function backgroundWords(chat) {
  const running = runningIn(chat);
  return !running.length ? '' : running.every(({kind}) => kind) ? 'works in the background' : 'runs a terminal';
}

// Only what rests can go. Answers why a chat or a project must stay in sight.
function keepsInSight(item) {
  if (item.type === 'group') return topics(item).some(keepsInSight) ? 'Has active agents' : '';
  if (item.launching || item.forking) return 'Starts now';
  return {working:'Works now',needs:'Waits for you'}[asksInReply(item) ? 'needs' : item.agent?.state]
    ?? (helpersOf(item).some(isHelper) ? 'Has helpers' : backgroundWords(item).replace(/^./,letter => letter.toUpperCase())
      || (helpersOf(item).some(keepsInSight) ? 'Has active forks' : ''));
}
function hide(item) {
  operation('Hide');
  withoutRow(item,() => {
    forgetMove();
    item.hidden = true;
  });
}
// A project comes back with all in it, also with what the user hid there before.
function show(item) {
  operation('Show');
  forgetMove();
  bringOut(item);
  unmarkInside(item);
  render(item);
}
function unmarkInside(place) {
  for (const item of descendants(place)) delete item.hidden;
}
// One row leaves a hidden project alone: each other row there gets a mark of its own.
function bringOut(item) {
  const projects = ancestors(item).filter(place => place.type !== 'topic'),path = [...projects.slice(1),item];
  const inHidden = path.slice(path.findIndex(place => place.hidden));
  for (const [n,place] of inHidden.entries()) {
    delete place.hidden;
    const next = inHidden[n+1];
    if (next) for (const child of rowsIn(place)) if (child !== next && !child.parked && !isFleeting(child)) child.hidden = true;
  }
  for (const project of projects) project.expanded = true;
}
// A project that is itself in sight opens, so the rows that come back can be seen.
function showAllIn(project) {
  project.expanded = true;
  show(project);
}
// A message or another agent can wake a hidden agent, and an agent that is active must be in sight.
const activeHidden = () => descendants(state.root).filter(item => item.type === 'topic' && canShow(item) && keepsInSight(item));
function bringOutActive() {
  const back = activeHidden();
  if (!back.length) return;
  back.forEach(bringOut);
  chat()?.demo?.toast(back.map(({name}) => name).join(', ') + (back.length === 1 ? ' is' : ' are') + ' active and back in place');
}
function visibilityRow(item) {
  if (canShow(item)) return [{name:'Show',icon:actionIcon('show'),run:() => show(item)}];
  if (item.parked || !standsAlone(item)) return [];
  const reason = keepsInSight(item);
  return [{name:'Hide',icon:actionIcon('hide'),off:!!reason,value:reason,run:() => hide(item)}];
}

const shelfRow = () => ({id:'hidden:',type:'history',name:'Hidden',parent:state.root,opens:'shelfOpen'});
const aroundRow = project => ({id:'around:'+project.id,type:'history',name:project.name,parent:project,opens:'shelfFolded'});
function drawShelf() {
  const items = hiddenIn(state.root),open = !!state.root.shelfOpen;
  const scroll = shelf.querySelector('.children')?.scrollTop ?? 0;
  shelf.hidden = !items.length;
  shelf.innerHTML = !items.length ? '' : `<div class="entry"><div class="row history" data-id="hidden:">
    ${primary(icon('hide')+text('name','Hidden')+chevron(),'Show or hide the hidden projects and chats',`aria-expanded="${open}"`)}</div>
    ${open ? `<div class="children">${items.map(shelfEntry).join('')}</div>` : ''}</div>`;
  if (open && items.length) shelf.querySelector('.children').scrollTop = scroll;
}
// A project in sight stands here only to show the place of what is hidden in it.
function shelfEntry(item) {
  if (item.hidden) return entry(item);
  const appearance = projectAppearance(item),open = !item.shelfFolded;
  return `<div class="entry project around" ${projectStyle(appearance)}>
    <div class="row group history" data-id="around:${item.id}">
      ${primary(projectIcon(appearance)+text('name',item.name)+chevron(),'Place of what is hidden in '+item.name,`aria-expanded="${open}"`)}
      ${action('show','Show all that is hidden in '+item.name)}</div>
    ${open ? `<div class="children">${hiddenIn(item).map(shelfEntry).join('')}</div>` : ''}</div>`;
}
