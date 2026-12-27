// While the settings are open, the sidebar shows their sections instead of the tree. The tree stays below as it was.
// A group of sections is the same card as a project, and a section the same card as a chat.
const sections = $('#sections');
const groupLooks = {
  Chat:{icon:'M2 2.5h12V11H7.5l-3 3v-3H2Z',color:'Violet',tint:true},
  Sidebar:{icon:'M1.5 2.5h13v11h-13ZM6 2.5v11',color:'Teal',tint:true},
  App:{icon:'M1.5 3h13v10h-13ZM1.5 6h13',color:'Amber',tint:true}
};
const folded = new Set();
let chosenSection;
const inSettings = () => nav.classList.contains('in-settings');

function sectionRow({id,name,icon,chosen}) {
  return `<div class="entry"><div class="row section ${chosen ? 'current' : ''}"><button class="primary" data-section="${id}"
    ${chosen ? 'aria-current="true"' : ''}>${chatIcon({appearance:{icon}})}${text('name',name)}</button></div></div>`;
}
function sectionGroup(name, items) {
  const look = projectAppearance({appearance:groupLooks[name]}),open = !folded.has(name);
  return `<div class="entry project" ${projectStyle(look)}>
    <div class="row group"><button class="primary" data-group="${esc(name)}" aria-expanded="${open}">${projectIcon(look)}${text('name',name)}${chevron()}</button></div>
    <div class="children" ${open ? '' : 'hidden'}>${items.map(sectionRow).join('')}</div></div>`;
}
/** list: the sections of the open settings, or nothing after they closed. */
function showSections(list) {
  nav.classList.toggle('in-settings',!!list);
  nav.setAttribute('aria-label',list ? 'Settings' : 'Projects and chats');
  if (!list) return;
  if (overlayMode()) showPanel(false);
  // A section that opens from a menu must be in sight.
  const {id,group} = list.find(({chosen}) => chosen);
  if (chosenSection !== id) folded.delete(group);
  chosenSection = id;
  sections.innerHTML = [...Map.groupBy(list,section => section.group)].map(([name,items]) => sectionGroup(name,items)).join('');
}
function foldGroup(button, open = button.getAttribute('aria-expanded') !== 'true') {
  if (open) folded.delete(button.dataset.group);
  else folded.add(button.dataset.group);
  button.setAttribute('aria-expanded',open);
  button.closest('.project').querySelector('.children').hidden = !open;
}
const sectionButtons = () => [...sections.querySelectorAll('button')].filter(button => button.checkVisibility());
function focusSection() {
  (sectionButtons().find(button => button.matches('[aria-current]')) ?? sectionButtons()[0]).focus();
}
nav.addEventListener('click',({target}) => {
  if (target.closest('.back')) return chat().demo.closeSettings();
  const group = target.closest('[data-group]'),row = target.closest('[data-section]');
  if (group) foldGroup(group);
  if (row) chat().demo.openSettings(row.dataset.section);
});
// The arrows walk over the way back, the groups and the sections, and fold a group, as they do in the tree.
nav.addEventListener('keydown',event => {
  if (!inSettings()) return;
  const button = root.activeElement,open = {ArrowRight:true,ArrowLeft:false}[event.key];
  const step = {ArrowDown:1,ArrowUp:-1}[event.key];
  if (step) {
    const items = [$('.back'),...sectionButtons()];
    items[items.indexOf(button)+step]?.focus();
  } else if (open !== undefined && button.matches('[data-group]')) foldGroup(button,open);
  else return;
  event.preventDefault();
  event.stopPropagation();
},true);
