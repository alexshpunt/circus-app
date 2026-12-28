// While a page of the window is open, such as the settings, the sidebar shows its rows instead of the tree. The tree
// stays below as it was. A group is the same card as a project, and a row the same card as a chat.
const sections = $('#sections');
const folded = new Set();
let chosenRow;
// What the page gave last. Its buttons belong to these rows.
let shownPage;
const onPage = () => nav.classList.contains('on-page');
const pageButtons = (buttons = []) => buttons.map(({icon:kind,name},index) =>
  `<button class="icon-button" data-button="${index}" title="${esc(name)}" aria-label="${esc(name)}">${icon(kind)}</button>`).join('');

function pageRow({id,name,about,icon,chat:owner,state:mark,word,title = '',chosen,buttons}) {
  const classes = ['row section',about && 'two-lines',chosen && 'current',mark && 's-'+mark+' steady'].filter(Boolean).join(' ');
  const lines = about ? `<span class="lines">${text('name',name)}<small>${esc(about)}</small></span>` : text('name',name);
  return `<div class="entry"><div class="${classes}">${mark ? light : ''}<button class="primary" data-section="${esc(id)}" title="${esc(title)}"
    ${chosen ? 'aria-current="true"' : ''}>${chatIcon(get(owner) ?? {appearance:{icon}})}${lines}${word ? text('word',word) : ''}</button>${pageButtons(buttons)}</div></div>`;
}
function pageGroup({name,look,note,rows,buttons}) {
  const shown = projectAppearance({appearance:look}),open = !folded.has(name);
  return `<div class="entry project" ${projectStyle(shown)}>
    <div class="row group"><button class="primary" data-group="${esc(name)}" aria-expanded="${open}">${projectIcon(shown)}${text('name',name)}${chevron()}${note ? text('word',note) : ''}</button>${pageButtons(buttons)}</div>
    <div class="children" ${open ? '' : 'hidden'}>${rows.map(pageRow).join('')}</div></div>`;
}
/** page: the rows of the open page, see window-pages/index.js, or nothing after it closed. */
function showSections(page) {
  const isNew = page && nav.getAttribute('aria-label') !== page.title;
  nav.classList.toggle('on-page',!!page);
  nav.setAttribute('aria-label',page ? page.title : 'Projects and chats');
  takeField(page);
  shownPage = page && filterRows(page);
  if (!page) return;
  // A row that opens from a menu must be in sight.
  const group = page.groups.find(({rows}) => rows.some(({chosen}) => chosen)),id = group?.rows.find(({chosen}) => chosen).id;
  if (overlayMode() && (isNew || chosenRow !== id)) showPanel(false);
  if (chosenRow !== id) folded.delete(group?.name);
  chosenRow = id;
  // The rows change also while the user is in them.
  const had = sections.contains(root.activeElement),{section,group:name} = had && root.activeElement.closest('.row').querySelector('.primary').dataset || {};
  const at = sectionButtons().findIndex(({dataset}) => section !== undefined ? dataset.section === section : dataset.group === name),top = isNew ? 0 : sections.scrollTop;
  sections.innerHTML = shownPage.groups.map(pageGroup).join('') || `<div class="empty">${esc(shownPage.empty ?? '')}</div>`;
  sections.scrollTop = top;
  if (!had) return;
  // The row that takes the place of a cleared one gets the focus.
  const buttons = sectionButtons();
  (buttons.find(({dataset}) => section !== undefined ? dataset.section === section : dataset.group === name) ?? buttons[Math.min(at,buttons.length - 1)] ?? $('.back')).focus({preventScroll:true});
}
function foldGroup(button, open = button.getAttribute('aria-expanded') !== 'true') {
  if (open) folded.delete(button.dataset.group);
  else folded.add(button.dataset.group);
  button.setAttribute('aria-expanded',open);
  button.closest('.project').querySelector('.children').hidden = !open;
}
const sectionButtons = () => [...sections.querySelectorAll('.primary')].filter(button => button.checkVisibility());
/** The group or the row of the page that this element of the sidebar shows. */
function pageItem(row) {
  const {section,group} = row.querySelector('.primary').dataset;
  return group === undefined ? shownPage.groups.flatMap(({rows}) => rows).find(({id}) => id === section) : shownPage.groups.find(({name}) => name === group);
}
/** run() can answer {text, restore}: what happened, and the way back. */
function runOnPage(run) {
  const done = run();
  if (done) offerUndo({chats:[],restore:done.restore},done.text);
}
const chosenButton = () => sectionButtons().find(button => button.matches('[aria-current]'));
function focusSection() {
  (chosenButton() ?? sectionButtons()[0] ?? $('.back')).focus();
}
nav.addEventListener('click',({target}) => {
  if (target.closest('.back')) return chat().demo.pages.close();
  const button = target.closest('#sections [data-button]');
  if (button) return runOnPage(pageItem(button.closest('.row')).buttons[button.dataset.button].run);
  const group = target.closest('[data-group]'),row = target.closest('[data-section]');
  if (group) foldGroup(group);
  if (!row) return;
  if (overlayMode()) showPanel(false);
  chat().demo.pages.choose(row.dataset.section);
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
