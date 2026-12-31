// The page of Circus Prototype: the list of all states, and next to it the program in one of them.
const {all} = require('catalog');
const KEPT = 'states.open',FOLDED = 'states.folded';
const at = id => document.getElementById(id),pageOfApp = JSON.parse(at('app').textContent),player = JSON.parse(at('player').textContent);
const bridge = window.chrome?.webview;
document.head.append(Object.assign(document.createElement('style'),{textContent:require('icon-button').css + require('find-field')}));
at('search').insertAdjacentHTML('beforebegin',require('find-icons').panel);
let current;

const escaped = text => text.replace(/[&<>"]/g,sign => `&#${sign.charCodeAt()};`);
function draw() {
  const words = at('search').value.toLowerCase().split(/\s+/).filter(Boolean);
  const fits = ({place,name,about = ''}) => words.every(word => `${place} ${name} ${about}`.toLowerCase().includes(word));
  const found = all.filter(fits),places = Map.groupBy(found,({place}) => place);
  at('list').innerHTML = [...places].map(([place,states]) => `<section><h2>${escaped(place)}<small>${states.length}</small></h2>${states.map(({id,name,about}) =>
    `<button data-id="${id}" title="${escaped(about ?? name)}"${id === current ? ' aria-current="true"' : ''}>${escaped(name)}</button>`).join('')}</section>`).join('')
    || '<p>No state has these words.</p>';
  at('count').textContent = words.length ? `${found.length} of ${all.length}` : all.length;
}
function show(id) {
  current = all.some(state => state.id === id) ? id : all[0].id;
  localStorage.setItem(KEPT,current);
  // The Windows app takes messages only from its own address, so the hash is for a browser.
  if (!bridge) history.replaceState(null,'','#' + current);
  // The script is the same for each state, so the check of the states has it only once.
  at('stage').dataset.id = current;
  const start = `<script>${player}.require('play')(frameElement.dataset.id).then(()=>parent.postMessage({opened:true},'*'),error=>{console.error(error);parent.postMessage({opened:true,problem:error.message},'*')})<\/script>`;
  document.body.dataset.state = 'opening';
  at('problem').hidden = true;
  // A new page for each state, so that nothing of the last one stays. The Windows app refuses the address of a blob.
  at('stage').srcdoc = pageOfApp.replace('<meta charset="utf-8">',tag => tag + start);
  for (const button of at('list').querySelectorAll('button')) button.toggleAttribute('aria-current',button.dataset.id === current);
  const {place,name} = all.find(state => state.id === current);
  document.title = `${name} — ${place} · Circus Prototype`;
}
function fold(isFolded) {
  document.body.classList.toggle('folded',isFolded);
  localStorage.setItem(FOLDED,isFolded);
  at('fold').title = isFolded ? 'Show the states' : 'Hide the states';
  at('fold').setAttribute('aria-label',at('fold').title);
  at('fold').setAttribute('aria-expanded',String(!isFolded));
}
function move(by) {
  const shown = [...at('list').querySelectorAll('button')],next = shown[shown.findIndex(({dataset}) => dataset.id === current) + by];
  if (!next) return;
  show(next.dataset.id);
  next.scrollIntoView({block:'nearest'});
}
window.addEventListener('message',({data,source}) => {
  if (source !== at('stage').contentWindow) return;
  if (data.fromState) bridge?.postMessage(data.fromState);
  if (!data.opened) return;
  document.body.dataset.state = data.problem ? 'failed' : 'open';
  at('problem').hidden = !data.problem;
  at('problem').textContent = data.problem ?? '';
});
bridge?.addEventListener('message',({data}) => {
  // The page of the app in a state starts with its own size. Later changes come from the real window.
  if (data.type === 'size' || data.type === 'start') at('stage').contentWindow.fromApp?.({type:'size',maximized:data.maximized});
});
// The app asks for these before a reload and before a restart. The open state is stored already.
window.captureSession = () => ({state:current});
window.restartLosses = () => [];
at('list').onclick = ({target}) => {const button = target.closest('button');if (button) show(button.dataset.id)};
at('search').oninput = draw;
at('search').onkeydown = event => {
  const by = {ArrowDown:1,ArrowUp:-1}[event.key];
  if (by) {event.preventDefault();move(by)}
  if (event.key === 'Escape') {at('search').value = '';draw()}
};
at('fold').onclick = () => fold(!document.body.classList.contains('folded'));
at('again').onclick = () => show(current);
window.addEventListener('hashchange',() => show(location.hash.slice(1)));

fold(localStorage.getItem(FOLDED) === 'true');
show(location.hash.slice(1) || localStorage.getItem(KEPT));
draw();
at('list').querySelector('[aria-current]')?.scrollIntoView({block:'center'});
bridge?.postMessage({type:'ready',seeds:[]});
