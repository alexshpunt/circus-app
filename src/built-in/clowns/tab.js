// The routines of a clown in the side panel: the timeline, the whole set, and the page of one routine.
// The user looks here, and can start a routine, turn it off and delete it. The clown makes and changes it, as the user says in the chat.
const {create,button,check} = require('./dom');
const createPage = require('./page');
const views = require('./views');
const {liveRun,isLive} = require('clowns/routines');
const {say} = require('clowns/schedule');
const {startOf} = require('message/from-agent');

const VIEWS = {time:'Timeline',all:'All routines'},REDRAW_MS = 30_000;
const PENDING = {start:'Starting…',undo:'Taking it back…',remove:'Deleting…'};
const PAUSED = {failures:'Paused after 3 failures',over:'Over',user:'Paused',clown:'Paused by the clown'};

/** store: see sidebar/routines.js. id: of the row of the clown. */
module.exports = function createRoutinesTab(circus, store, id) {
  const {kit} = circus,{createTab,nameTab,chooseTab,followRow} = kit.tabs;
  let view = 'time',page;
  const unfolded = new Set(),folded = new Set();
  const list = create('div',{className:'clown-list'});
  const names = create('div',{className:'tab-row',role:'tablist',ariaLabel:'Routines'});
  const picks = Object.entries(VIEWS).map(([key,name]) => {
    const pick = createTab({closes:false});
    nameTab(pick,name);
    pick.dataset.view = key;
    pick.firstElementChild.onclick = () => choose(key);
    return pick;
  });
  names.append(...picks);
  names.addEventListener('keydown',event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    choose(view === 'time' ? 'all' : 'time');
  });
  followRow(names);
  const tab = circus.addTab({name:'Routines',icon:'timer',open:() => show(),bar:create('div',{className:'review-bar tab-bar clown-bar'},names)}),{box} = tab;
  const home = create('div',{className:'clown-routines'},list);
  box.append(home);
  const focusTab = () => names.querySelector('[aria-selected=true]').focus();
  const headOf = routine => routine && list.querySelector(`[data-routine="${CSS.escape(routine)}"] .routine-head`);

  function leave() {
    page = undefined;
    box.replaceChildren(home);
  }
  /** Shows a view, also from the page of a routine. */
  function choose(key) {
    view = key;
    leave();
    paint();
    focusTab();
  }
  /** Shows the tab, or the page of a routine. */
  function show(routine) {
    tab.open();
    if (routine) openPage(routine);
    else paint();
  }
  function openPage(which) {
    if (!store.of(id).routines.some(one => one.id === which)) return;
    page = createPage(circus,store,id,{id:which,tools,close(focus) {
      const hadFocus = page.element.contains(document.activeElement);
      leave();
      paint();
      if (focus || hadFocus) (headOf(focus) ?? names.querySelector('[aria-selected=true]')).focus();
    }});
    box.replaceChildren(page.element);
    box.scrollTop = 0;
    paint();
    page.focus();
  }
  function stateOf(routine) {
    const {paused,next} = routine,live = liveRun(routine);
    if (PENDING[store.pending(routine.id)]) return PENDING[store.pending(routine.id)];
    if (live) return live.state === 'waiting' ? 'Needs you' : 'Running now';
    if (paused) return PAUSED[paused];
    if (store.of(id).isAway) return 'Waits in the archive';
    return next ? 'Next ' + say(next,Date.now()) : '';
  }
  /** Runs an action of the store. Its result comes with the next look at the routines. */
  const act = started => started.catch(error => kit.toast(error.message));
  function icon() {
    const mark = create('span',{className:'routine-icon'});
    mark.innerHTML = kit.icon('timer');
    return mark;
  }
  /** The button with the routine. A press opens its page. */
  function head({id}, className, ...content) {
    const one = button('routine-head ' + className,'',() => openPage(id),'Open the routine');
    one.append(...content);
    return one;
  }
  /** Whether it starts by itself. One whose only time is over has no choice. */
  function toggle({id:which,name,paused}, text) {
    if (paused === 'over') return [];
    const one = check({text,label:'Start ' + name + ' by itself',checked:!paused,title:paused ? 'It is paused' : 'It starts by itself',change:isOn => act(store.turn(which,isOn))});
    one.firstChild.dataset.act = 'turn';
    one.firstChild.disabled = !!store.pending(which);
    return [one];
  }
  /** Begins a message to the clown. The user goes on with it. */
  function tellClown(words) {
    window.demo.focusDraft();
    setTimeout(() => document.execCommand('insertText',false,words));
  }
  const openRun = run => act(store.open(id,run));
  const tools = {stateOf,icon,toggle,tellClown,act,openRun,textOf:run => startOf(run.text ?? '')};
  const empty = name => create('div',{className:'clown-empty'},create('strong',{textContent:'No routines yet'}),
    create('span',{textContent:'Tell ' + name + ' in the chat what to do and when, such as “every morning, tell me what waits for me”.'}));
  function group(name, sign, rows) {
    const lead = create('span',{className:'routine-icon'});
    lead.innerHTML = kit.icon(sign);
    const card = kit.card({name,lead,isCarrier:true,open:!folded.has(name),toggled:isOpen => isOpen ? folded.delete(name) : folded.add(name)});
    card.body.append(...rows);
    return card.element;
  }
  /** Draws the open view again. The focus stays on the same button. */
  function paint() {
    const clown = store.of(id);
    if (!clown || !tab.isOpen()) return;
    for (const pick of picks) chooseTab(pick,pick.dataset.view === view);
    if (page) return page.paint();
    const now = document.activeElement,held = list.contains(now) && {place:now.closest('[data-routine],[data-key]'),act:now.dataset.act};
    const nodes = clown.routines.length ? views[view]({...tools,routines:clown.routines,isAway:clown.isAway,head,isLive,group,showAll:() => choose('all'),
      folds:{has:key => unfolded.has(key),open(key) {
        unfolded.add(key);
        paint();
      }}}) : [empty(clown.name)];
    list.className = 'clown-list is-' + view;
    list.replaceChildren(...nodes);
    if (!held?.place) return;
    const {routine,key} = held.place.dataset;
    const place = [...list.querySelectorAll(routine ? '[data-routine]' : '[data-key]')].find(({dataset}) => routine ? dataset.routine === routine : dataset.key === key);
    (held.act && place?.querySelector(`[data-act="${held.act}"]`) || (routine ? headOf(routine) : place))?.focus({preventScroll:true});
  }
  const timer = setInterval(paint,REDRAW_MS);
  addEventListener('pagehide',() => clearInterval(timer));
  return {paint,show};
};
