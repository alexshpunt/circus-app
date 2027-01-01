// The bar over the steps in History: which of them show, and how many there are.
const {chevron} = require('chevron'),{cross} = require('cross');
const SLOW = 10_000; // ms
const MOST_LOADS = 10;
const KINDS = [
  {id:'all',name:'All steps'},
  {id:'failed',name:'Failed steps'},
  {id:'slow',name:'Steps over 10 s'},
  {id:'changed',name:'Changed files'},
  {id:'events',name:'Context and model'}
];

/**
 * area: the column of History. turns(): all turns. actionsOf(step), hasFailed(action): see steps/describe.js.
 * compactionsOf(turn): what cut the context. open(options): the menu. changed(): draws all steps again.
 * older: {place(): where the part that is not loaded ends, or undefined, countFailed(): how many failed steps it has}.
 */
module.exports = function createStepFilter({area,turns,actionsOf,hasFailed,toneOf,compactionsOf,open,item,changed,older}) {
  let kind = 'all',drawing = false;
  // The ends of the parts that asked for an older one since the last choice.
  const asked = new Set();
  // The failed steps before this place of the history. Undefined until the host told them.
  let before,olderFailed;
  const bar = document.createElement('div');
  bar.className = 'review-bar history-bar';
  bar.innerHTML = `<button data-pick title="Which steps show" aria-haspopup="menu" aria-expanded="false"><span></span>${chevron()}</button>
    <button data-show-all title="Show all steps" aria-label="Show all steps">${cross}</button><span class="history-count" role="status"></span>`;
  area.prepend(bar);
  const [pick,reset] = bar.querySelectorAll('button'),count = bar.querySelector('.history-count');

  function fits(which, step, id) {
    if (which === 'all') return true;
    if (id[0] === 'n') return which === 'events' || which === 'failed' && toneOf(step) === 'failed';
    if (/^[tm]/.test(id)) return false;
    if (which === 'events') return actionsOf(step).some(({prompt}) => prompt);
    if (which === 'failed') return !!step.fail || actionsOf(step).some(hasFailed);
    if (which === 'slow') return step.durationMs >= SLOW;
    return which === 'changed' && actionsOf(step).some(({after}) => after !== undefined);
  }
  const stepsOf = ({tools,notices = []}) => [...tools.filter(({isStart}) => !isStart).map(step => [step,'0']),...notices.map(step => [step,'n'])];
  function amount(which) {
    return turns().reduce((sum,turn) => sum+stepsOf(turn).filter(([step,id]) => fits(which,step,id)).length
      +(['all','events'].includes(which) ? compactionsOf(turn).length : 0),0);
  }
  function choose(next) {
    kind = next;
    asked.clear();
    paint();
    changed();
    area.scrollTop = 0;
  }
  function askOlder() {
    const place = older.place();
    if (kind !== 'failed' || place === before) return;
    before = place;
    olderFailed = undefined;
    if (place) older.countFailed().then(count => {
      if (place !== before) return;
      olderFailed = count;
      paint();
    },() => {});
  }
  // A chat draws many turns at once.
  function paintSoon() {
    if (drawing) return;
    drawing = true;
    requestAnimationFrame(() => {
      drawing = false;
      paint();
    });
  }
  function paint() {
    askOlder();
    const all = amount('all'),steps = (older.place() ? 'loaded ' : '')+(all === 1 ? 'step' : 'steps');
    const text = kind === 'all' ? `${all} ${steps}` : `${amount(kind)} of ${all} ${steps}`+(kind === 'failed' && older.place() && olderFailed ? ` · ${olderFailed} older` : '');
    bar.hidden = !all;
    pick.firstElementChild.textContent = KINDS.find(({id}) => id === kind).name;
    reset.hidden = kind === 'all';
    if (count.textContent !== text) count.textContent = text;
  }
  pick.onclick = () => {
    pick.setAttribute('aria-expanded','true');
    open({anchor:pick,width:230,onClose() {pick.setAttribute('aria-expanded','false');pick.focus({preventScroll:true})},onPick:row => row.run(),
      items:KINDS.map(({id,name}) => ({...item(name,() => choose(id),String(amount(id)),!amount(id)),current:id === kind}))});
  };
  reset.onclick = () => {choose('all');pick.focus()};
  return {paint:paintSoon,isOn:() => kind !== 'all',takes:(step,id) => fits(kind,step,id),takesCompactions:() => ['all','events'].includes(kind),
    /** Whether an older part may come for the steps that show. Without an end, one press could load a very long chat. */
    takesOlder() {
      if (kind === 'all' || kind === 'failed' && olderFailed === 0) return false;
      // A chat asks with each change, also many times for the same part.
      const place = older.place();
      if (asked.size < MOST_LOADS) asked.add(place);
      return asked.has(place);
    },
    showAll() {if (kind !== 'all') choose('all')}};
};
// The bar is the one of Changes and Files. Here the steps scroll below it.
module.exports.css = `
#main .history-bar {position:sticky;top:-10px;z-index:4;margin:-10px -12px 6px;background:var(--paper-fill,var(--bg))}
#main .history-bar[hidden] {display:none}
#main .history-bar .history-count {overflow:hidden;white-space:nowrap;margin:0 4px 0 auto;color:var(--muted)}
#main #activity>.history-bar~.a-turn :is(.call,.thought)[open]>summary {top:calc(var(--bar-height) - 10px)}
#main #activity>.a-turn .compact {margin-block:6px}
`;
