// While a page of the window is open, such as the settings, the sidebar shows its rows instead of the tree. The tree
// stays below as it was. A group is the same card as a project, and a row the same card as a chat.
const sections = $('#sections');
const folded = new Set();
let chosenRow;
const onPage = () => nav.classList.contains('on-page');

function pageRow({id,name,about,icon,chat:owner,state:mark,word,title = '',chosen}) {
  const classes = ['row section',about && 'two-lines',chosen && 'current',mark && 's-'+mark+' steady'].filter(Boolean).join(' ');
  const lines = about ? `<span class="lines">${text('name',name)}<small>${esc(about)}</small></span>` : text('name',name);
  return `<div class="entry"><div class="${classes}">${mark ? light : ''}<button class="primary" data-section="${esc(id)}" title="${esc(title)}"
    ${chosen ? 'aria-current="true"' : ''}>${chatIcon(get(owner) ?? {appearance:{icon}})}${lines}${word ? text('word',word) : ''}</button></div></div>`;
}
function pageGroup({name,look,note,rows}) {
  const shown = projectAppearance({appearance:look}),open = !folded.has(name);
  return `<div class="entry project" ${projectStyle(shown)}>
    <div class="row group"><button class="primary" data-group="${esc(name)}" aria-expanded="${open}">${projectIcon(shown)}${text('name',name)}${chevron()}${note ? text('word',note) : ''}</button></div>
    <div class="children" ${open ? '' : 'hidden'}>${rows.map(pageRow).join('')}</div></div>`;
}
/** page: the rows of the open page, see window-pages/index.js, or nothing after it closed. */
function showSections(page) {
  const isNew = page && nav.getAttribute('aria-label') !== page.title;
  nav.classList.toggle('on-page',!!page);
  nav.setAttribute('aria-label',page ? page.title : 'Projects and chats');
  takeField(page);
  if (!page) return;
  // A row that opens from a menu must be in sight.
  const group = page.groups.find(({rows}) => rows.some(({chosen}) => chosen)),id = group?.rows.find(({chosen}) => chosen).id;
  if (overlayMode() && (isNew || chosenRow !== id)) showPanel(false);
  if (chosenRow !== id) folded.delete(group?.name);
  chosenRow = id;
  // The rows change also while the user is in them.
  const {section,group:name} = root.activeElement?.dataset ?? {},had = sections.contains(root.activeElement),top = isNew ? 0 : sections.scrollTop;
  const {groups,empty} = filterRows(page);
  sections.innerHTML = groups.map(pageGroup).join('') || `<div class="empty">${esc(empty ?? '')}</div>`;
  sections.scrollTop = top;
  if (had) (sectionButtons().find(({dataset}) => section !== undefined ? dataset.section === section : dataset.group === name) ?? chosenButton() ?? $('.back')).focus();
}
function foldGroup(button, open = button.getAttribute('aria-expanded') !== 'true') {
  if (open) folded.delete(button.dataset.group);
  else folded.add(button.dataset.group);
  button.setAttribute('aria-expanded',open);
  button.closest('.project').querySelector('.children').hidden = !open;
}
const sectionButtons = () => [...sections.querySelectorAll('button')].filter(button => button.checkVisibility());
const chosenButton = () => sectionButtons().find(button => button.matches('[aria-current]'));
function focusSection() {
  (chosenButton() ?? sectionButtons()[0] ?? $('.back')).focus();
}
nav.addEventListener('click',({target}) => {
  if (target.closest('.back')) return chat().demo.pages.close();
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
    items[items.indexOf(button)+step]?.focus();
  } else if (open !== undefined && button.matches('[data-group]')) foldGroup(button,open);
  else return;
  event.preventDefault();
  event.stopPropagation();
},true);
