// While a page of the window is open, such as the settings, the sidebar shows its rows instead of the tree. A list, such as
// the Inbox, has only rows: the chats stay in the middle, and a row leads to one of them. A page lies over a list. The tree
// stays below as it was. A group is the same card as a project, and a row the same card as a chat.
const sections = $('#sections');
const folded = new Set();
let chosenRow;
// What the page gave last. Its buttons belong to these rows.
let shownPage;
// The rows of the open page, and the open list: {title, rows(), choose(id), chosen}.
let pageRows,openList;
const onPage = () => nav.classList.contains('on-page');
const pageButtons = (buttons = []) => buttons.map(({icon:kind,name},index) =>
  `<button class="icon-button" data-button="${index}" title="${esc(name)}" aria-label="${esc(name)}">${icon(kind)}</button>`).join('');

// The places of a page that the field found, below its row as the messages of a found chat.
const SHOWN_PLACES = 5;
function pagePlaces(id, hits) {
  if (!hits?.length) return '';
  const words = wordsOf(query.value),more = hits.length - SHOWN_PLACES;
  const place = ({block,quote},at) => `<button data-section="${esc(id)}" data-hit="${at}"><span>${block ? `<b>${marked(block,words,esc)}:</b> ` : ''}${marked(quote,words,esc)}</span></button>`;
  return `<div class="hits">${hits.slice(0,SHOWN_PLACES).map(place).join('')}${more > 0 ? `<span class="rest">${more} more on this page</span>` : ''}</div>`;
}
function pageRow({id,name,about,icon,agent,chat:owner,state:mark,word,title = '',chosen,buttons,hits}) {
  const drawing = pageRows?.interfaceIcons && !owner && !agent && actionIcon.library(icon,libraryIcons.get(icon),'harness');
  const classes = ['row section',about && 'two-lines',chosen && 'current',mark && 's-'+mark+' steady'].filter(Boolean).join(' ');
  const lines = about ? `<span class="lines">${text('name',name)}<small>${esc(about)}</small></span>` : text('name',name);
  return `<div class="entry"><div class="${classes}">${mark ? light : ''}<button class="primary" data-section="${esc(id)}" title="${esc(title)}"
    ${chosen ? 'aria-current="true"' : ''}>${drawing || chatIcon(get(owner) ?? {appearance:{icon},harness:agent})}${lines}${word ? text('word',word) : ''}</button>${pageButtons(buttons)}</div>${pagePlaces(id,hits)}</div>`;
}
// A row with rows of its own is a folder: a group inside the group. closed: the user opens it first.
const met = new Set(),keyOf = ({id,name}) => id ?? name;
const flatRows = rows => rows.flatMap(row => row.rows ? flatRows(row.rows) : [row]);
const allGroups = rows => rows.filter(({rows}) => rows).flatMap(row => [row,...allGroups(row.rows)]);
function pageGroup(group) {
  const {name,look,note,rows,buttons,closed} = group,key = keyOf(group);
  if (closed && !met.has(key)) folded.add(key);
  met.add(key);
  const shown = projectAppearance({appearance:look}),open = !folded.has(key) || !!(pageHasField() && query.value.trim());
  const drawing = pageRows?.interfaceIcons && actionIcon.library(shown.icon,libraryIcons.get(shown.icon),'project-icon');
  return `<div class="entry project" ${projectStyle(shown)}>
    <div class="row group"><button class="primary" data-group="${esc(key)}" aria-expanded="${open}">${drawing || projectIcon(shown)}${text('name',name)}${chevron()}${note ? text('word',note) : ''}</button>${pageButtons(buttons)}</div>
    <div class="children" ${open ? '' : 'hidden'}>${rows.map(row => row.rows ? pageGroup(row) : pageRow(row)).join('')}</div></div>`;
}
/** rows: of the open page, see window-pages/index.js, or false after it closed. */
function showPage(rows) {
  pageRows = rows || undefined;
  showSections(pageRows ?? listRows());
}
function listRows() {
  const rows = openList?.rows();
  // An error in rows() took the list away.
  if (!openList) return;
  const isChosen = ({id,chat:owner}) => id === openList.chosen && owner === state.selected?.id;
  return {title:openList.title,...rows,groups:rows.groups.map(group => ({...group,rows:group.rows.map(row => ({...row,chosen:isChosen(row)}))}))};
}
function updateList() {
  if (!pageRows) showSections(listRows());
}
/** own: {title, rows(), choose(id)}. Returns {open(), close(), isOpen(), update(), ids(), chosen(), mark(id)}. */
function createList(own) {
  const isOpen = () => openList === own;
  return {isOpen,
    open() {
      openList = own;
      if (mount.hidden) showPanel(true);
      updateList();
      if (isOpen() && !pageRows) focusSection();
    },
    close() {if (isOpen()) closeList()},
    update() {if (isOpen()) updateList()},
    /** The rows in their order, without those that the search hides. */
    ids:() => isOpen() ? flatRows(filterRows(listRows()).groups).map(({id}) => id) : [],
    chosen:() => own.chosen,
    /** The user is at this row now, without a press on it. */
    mark(id) {
      own.chosen = id;
      if (!isOpen()) return;
      updateList();
      if (!pageRows) sectionButtons().find(({dataset}) => dataset.section === id)?.scrollIntoView({block:'nearest'});
    }
  };
}
/** The chats of the sidebar are back. The chat in the middle stays. */
function closeList() {
  const hadFocus = nav.contains(root.activeElement);
  openList = undefined;
  updateList();
  if (hadFocus && !pageRows) focusItem(state.selected);
}
/** Closes what the sidebar shows over the tree. */
function closeSections(exit = false) {
  if (openList && !pageRows) closeList();
  else if (exit) chat().demo.pages.close();
  else chat().demo.pages.back();
}
function chooseSection(id, hit) {
  if (pageRows) return chat().demo.pages.choose(id,hit);
  openList.chosen = id;
  openList.choose(id);
  updateList();
}
/** page: {title} and the rows, or nothing for the tree. */
function showSections(page) {
  const isNew = page && nav.getAttribute('aria-label') !== page.title;
  nav.classList.toggle('on-page',!!page);
  nav.setAttribute('aria-label',page ? page.title : 'Projects and chats');
  $('.back').title = page?.backTitle ?? 'Back to the chats (Esc)';
  takeField(page);
  shownPage = page && filterRows(page);
  if (!page) return;
  // A row that opens from a menu must be in sight.
  const around = allGroups(page.groups).filter(({rows}) => flatRows(rows).some(({chosen}) => chosen)),id = flatRows(page.groups).find(({chosen}) => chosen)?.id;
  if (pageRows && overlayMode() && (isNew || chosenRow !== id)) showPanel(false);
  if (chosenRow !== id) for (const group of around) {
    met.add(keyOf(group));
    folded.delete(keyOf(group));
  }
  chosenRow = id;
  // The rows change also while the user is in them.
  const had = sections.contains(root.activeElement),held = had && (root.activeElement.closest('.row')?.querySelector('.primary') ?? root.activeElement);
  const {section,group:name,hit} = held.dataset ?? {};
  const isHeld = ({dataset}) => section !== undefined ? dataset.section === section && dataset.hit === hit : dataset.group === name;
  const at = sectionButtons().findIndex(isHeld),top = isNew ? 0 : sections.scrollTop;
  sections.innerHTML = shownPage.groups.map(pageGroup).join('') || `<div class="empty">${esc(shownPage.empty ?? '')}</div>`;
  sections.scrollTop = top;
  if (!had) return;
  // The row that takes the place of a cleared one gets the focus.
  const buttons = sectionButtons();
  (buttons.find(isHeld) ?? buttons[Math.min(at,buttons.length - 1)] ?? $('.back')).focus({preventScroll:true});
}
function foldGroup(button, open = button.getAttribute('aria-expanded') !== 'true') {
  if (open) folded.delete(button.dataset.group);
  else folded.add(button.dataset.group);
  button.setAttribute('aria-expanded',open);
  button.closest('.project').querySelector('.children').hidden = !open;
}
const sectionButtons = () => [...sections.querySelectorAll('.primary,.hits button')].filter(button => button.checkVisibility());
/** The group or the row of the page that this element of the sidebar shows. */
function pageItem(row) {
  const {section,group} = row.querySelector('.primary').dataset;
  return group === undefined ? flatRows(shownPage.groups).find(({id}) => id === section) : allGroups(shownPage.groups).find(item => keyOf(item) === group);
}
/** run() can answer {text, restore}: what happened, and the way back. */
function runOnPage(run) {
  const done = run();
  if (done) offerUndo({chats:[],restore:done.restore},done.text);
}
// A row can go to a place of the page or of the side panel by a drag, if the page takes it.
let carried;
const placeInChat = (x,y) => {
  const {left,top} = chat().frameElement.getBoundingClientRect();
  return [x - left,y - top];
};
// A page that runs apart from Circus takes the pointer, also from a drag that began here.
const coverPages = isCovered => chat().document.body.classList.toggle('moving-tab',isCovered);
nav.addEventListener('pointerdown',event => {
  const row = event.target.closest('#sections [data-section]');
  if (!row || event.button !== 0 || !event.isPrimary) return;
  const land = chat().demo.pages.landing();
  if (land) carried = {land,id:row.dataset.section,x:event.clientX,y:event.clientY,pointer:event.pointerId};
});
nav.addEventListener('pointermove',event => {
  if (carried?.pointer !== event.pointerId) return;
  const {clientX:x,clientY:y} = event,{land,id} = carried;
  if (!carried.active) {
    if (Math.hypot(x - carried.x,y - carried.y) < threshold) return;
    carried.active = suppressClick = true;
    nav.setPointerCapture(event.pointerId);
    coverPages(true);
  }
  workspace.ghost(land.describe(id),x,y);
  carried.target = land.hint(...placeInChat(x,y),id);
  nav.classList.toggle('invalid',!carried.target);
});
function dropRow(commit) {
  if (!carried) return;
  const {land,id,target,active} = carried;
  carried = undefined;
  if (!active) return;
  workspace.ghost();
  coverPages(false);
  land.clearHint();
  nav.classList.remove('invalid');
  if (commit && target) land.join(id,target);
}
nav.addEventListener('pointerup',() => dropRow(true));
nav.addEventListener('pointercancel',() => dropRow(false));
root.addEventListener('keydown',event => {
  if (event.key !== 'Escape' || !carried?.active) return;
  event.preventDefault();
  event.stopPropagation();
  dropRow(false);
},true);
const chosenButton = () => sectionButtons().find(button => button.matches('[aria-current]'));
function focusSection() {
  (chosenButton() ?? sectionButtons()[0] ?? $('.back')).focus();
}
nav.addEventListener('click',({target}) => {
  if (target.closest('.back')) return closeSections();
  const button = target.closest('#sections [data-button]');
  if (button) return runOnPage(pageItem(button.closest('.row')).buttons[button.dataset.button].run);
  const group = target.closest('[data-group]'),row = target.closest('[data-section]');
  if (group) foldGroup(group);
  if (!row) return;
  const {section,hit} = row.dataset,found = hit === undefined ? undefined : flatRows(shownPage.groups).find(({id}) => id === section).hits[hit];
  if (overlayMode()) showPanel(false);
  chooseSection(section,found);
});
// The arrows walk over the way back, the groups and the rows, and fold a group, as they do in the tree.
nav.addEventListener('keydown',event => {
  if (!onPage()) return;
  const button = root.activeElement,open = {ArrowRight:true,ArrowLeft:false}[event.key];
  const step = {ArrowDown:1,ArrowUp:-1}[event.key];
  if (step) {
    const items = [$('.back'),...pageHasField() ? [query] : [],...sectionButtons()];
    items[items.indexOf(button.closest('.row')?.querySelector('.primary') ?? button)+step]?.focus();
  } else if (open !== undefined && button.matches('[data-group]')) foldGroup(button,open);
  else return;
  event.preventDefault();
  event.stopPropagation();
},true);
