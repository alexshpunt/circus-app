// How the records for a message are picked: how many, how sure, from which catalogs and of which kinds, and what the user prefers.
const {create} = require('memory/dom'),{KINDS} = require('memory/words');
const {around} = require('memory/recall-scope');
const pickValue = require('settings/pick'),{chevron} = require('chevron');

/** Circus Core gives at most so many records that nothing checked. */
const MOST = [1,3,5,10,20],MOST_UNCHECKED = 5;
const STRICTNESS = {sure:['Only sure ones','Fewer records, and almost never a wrong one'],normal:['Normal','The limit that fits best'],more:['More','Also unsure ones, so some do not fit']};
const PLACES = {global:'Global',clowns:'Clowns'};

/**
 * projects(): those of this computer. catalogs(): resolves with those of the memory. save(rules): resolves when Circus Core has them.
 * textField: see editor/text-fields.js.
 */
module.exports = function createRecallRules({projects,catalogs,save,textField,Pop,esc}) {
  const box = create('div',{className:'recall-rules'});
  const row = (key, name, title) => `<div class="settings-row" data-row="${key}"><span id="recall-${key}">${name}</span><div><button type="button" class="minibtn settings-pick" aria-labelledby="recall-${key}" title="${title}"></button></div></div>`;
  const list = (key, name, title) => `<div class="settings-row" data-row="${key}"><span>${name}</span><div><button type="button" class="minibtn recall-open" aria-expanded="false" title="${title}"><span></span>${chevron()}</button></div><div class="settings-more"><div class="recall-choices" hidden></div></div></div>`;
  box.innerHTML = `<h3>How they are picked</h3>
    <div class="settings-card">
      ${row('most','At most','How many records a message brings')}
      ${row('strictness','How sure','How sure it must be that a record helps')}
      ${list('catalogs','From the catalogs','Choose the catalogs that give records')}
      ${list('kinds','Kinds of records','Choose the kinds of records that come')}
      <form class="settings-block" data-row="wishes"><label class="settings-field"><span>What helps, in your own words</span><textarea rows="2" maxlength="1000" placeholder="For example: Leave out lessons about old versions."></textarea></label>
        <p class="settings-foot" data-reader>The model reads this with each message. It works best for what to leave out.</p>
        <div class="settings-actions"><button type="button" class="minibtn" data-cancel title="Discard your changes">Cancel</button><button class="mainbtn" title="Save what helps">Save</button></div></form>
    </div>
    <p class="settings-error" role="alert"></p>`;
  const find = query => box.querySelector(query),part = key => find(`[data-row=${key}]`),field = find('textarea'),form = part('wishes'),buttons = form.querySelectorAll('button');
  // rules: as the user sees them, also before Circus Core has them. place: the project that they are for.
  let rules,place,isUnchecked,extension,known,fault,isDirty = false,saving = Promise.resolve(),waiting = 0;
  textField(field);
  const say = text => {find(':scope>.settings-error').textContent = text};

  const most = () => isUnchecked ? Math.min(rules.most,MOST_UNCHECKED) : rules.most;
  /** An extension tells which of these it reads, and without a model they have no effect. */
  const isUsed = key => !isUnchecked && (!extension || extension.uses.includes(key));
  /** The catalogs that an agent there can read: {name of the place: catalogs}. */
  function shownCatalogs() {
    const all = projects(),at = all.findIndex(project => project.place === place),depth = all[at]?.depth;
    const end = all.findIndex((project, other) => other > at && project.depth <= depth);
    const readable = new Set(['global',place,...around(all,place).map(project => project.place),...all.slice(at,end < 0 ? undefined : end).map(project => project.place)]);
    const shown = (known ?? []).filter(({project}) => !place || readable.has(project));
    const order = ({project}) => project === 'global' ? -1 : (all.findIndex(({place}) => place === project) + 1 || all.length + 1);
    return Object.entries(Object.groupBy(shown.toSorted((a, b) => order(a) - order(b) || a.name.localeCompare(b.name)),
      ({project}) => PLACES[project] ?? all.find(({place}) => place === project)?.name ?? 'Another project'));
  }
  const countOf = (all, off) => {
    const left = all.filter(id => !off.includes(id)).length;
    return left === all.length ? 'All' : `${left} of ${all.length}`;
  };
  const check = (key, id, name, title = '') => `<label class="settings-switch" title="${esc(title)}"><input type="checkbox" data-off="${key}" value="${esc(id)}"${rules[key].includes(id) ? '' : ' checked'}><span>${esc(name)}</span></label>`;
  /** Draws only what is another text, because the focus can be in it. */
  function fill(element, html) {
    if (element.html !== html) element.innerHTML = element.html = html;
    for (const input of element.querySelectorAll('input')) input.checked = !rules[input.dataset.off].includes(input.value);
  }
  function drawList(key, count, html) {
    part(key).querySelector('.recall-open>span').textContent = count;
    fill(part(key).querySelector('.recall-choices'),html);
  }
  function draw() {
    const places = shownCatalogs(),ids = places.flatMap(([,catalogs]) => catalogs.map(({id}) => id)),{catalogs_off:off,kinds_off:kindsOff} = rules;
    part('most').querySelector('button').innerHTML = pickValue(most(),MOST);
    part('strictness').hidden = !isUsed('strictness');
    form.hidden = !isUsed('wishes');
    find('[data-reader]').textContent = extension ? 'The extension reads this with each message.' : 'The model reads this with each message. It works best for what to leave out.';
    part('strictness').querySelector('button').innerHTML = pickValue(STRICTNESS[rules.strictness][0],Object.values(STRICTNESS).map(([name]) => name));
    drawList('catalogs',known ? countOf(ids,off) : off.length ? 'Some' : 'All',fault ? `<p>The catalogs did not come: ${esc(fault)}</p>` : !known ? '<p>The catalogs are loading…</p>'
      : places.map(([name,catalogs]) => `<p>${esc(name)}</p>${catalogs.map(({id,name,description}) => check('catalogs_off',id,name,description)).join('')}`).join('') || '<p>The memory has no catalogs yet.</p>');
    drawList('kinds',countOf(Object.keys(KINDS),kindsOff),Object.entries(KINDS).map(([id,name]) => check('kinds_off',id,name)).join(''));
    if (!isDirty && field.value !== rules.wishes) field.value = rules.wishes;
    for (const button of buttons) button.disabled = !isDirty;
  }
  /** One request after the other, because each has all rules and the last one counts. */
  function change(changes) {
    const now = rules = {...rules,...changes};
    say('');
    draw();
    waiting++;
    return saving = saving.then(() => save(now)).then(() => true,error => {
      say('Not saved: ' + error.message);
      return false;
    }).finally(() => {waiting--});
  }
  function menu(anchor, items) {Pop.open({anchor,width:260,items,onPick:item => item.run()})}
  part('most').querySelector('button').onclick = ({currentTarget}) => menu(currentTarget,MOST.filter(count => !isUnchecked || count <= MOST_UNCHECKED)
    .map(count => ({name:String(count),current:count === most(),run:() => change({most:count})})));
  part('strictness').querySelector('button').onclick = ({currentTarget}) => menu(currentTarget,Object.entries(STRICTNESS)
    .map(([id,[name,desc]]) => ({name,desc,current:id === rules.strictness,run:() => change({strictness:id})})));
  const unfold = (button, isOpen) => {
    button.setAttribute('aria-expanded',isOpen);
    button.closest('.settings-row').querySelector('.recall-choices').hidden = !isOpen;
  };
  for (const button of box.querySelectorAll('.recall-open')) button.onclick = () => unfold(button,button.getAttribute('aria-expanded') !== 'true');
  box.addEventListener('change',({target}) => {
    const key = target.dataset.off;
    if (key) change({[key]:target.checked ? rules[key].filter(id => id !== target.value) : [...rules[key],target.value]});
  });
  const clean = () => {
    isDirty = false;
    draw();
  };
  field.oninput = () => {
    isDirty = field.value !== rules.wishes;
    for (const button of buttons) button.disabled = !isDirty;
  };
  form.querySelector('[data-cancel]').onclick = () => {
    clean();
    field.focus();
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const before = rules.wishes,from = place;
    isDirty = false;
    if (await change({wishes:field.value.trim()}) || from !== place) return;
    // The text stays in the field for the next try.
    rules = {...rules,wishes:before};
    isDirty = true;
    draw();
  };
  return {
    box,
    /** now: the rules in Circus Core. isUnchecked: no model picks. extension: the one that picks, with the settings that it uses. */
    paint(now, next) {
      if (next.place !== place) {
        isDirty = false;
        say('');
      }
      ({place,isUnchecked,extension} = next);
      // The answer can be older than the last press of the user.
      if (!waiting) rules = {...now};
      draw();
    },
    /** After a fault: what Circus Core really has. */
    async load() {
      try {
        known = await catalogs();
        fault = undefined;
      } catch (error) {
        fault = error.message;
      }
      if (rules) draw();
    }
  };
};
module.exports.css = `
.recall-rules {display:grid;gap:8px}
.recall-rules .recall-open {display:flex;align-items:center;gap:8px}
#settings .settings-memory .recall-choices label {min-height:32px}
.recall-choices p:not(:first-child) {margin-top:8px}
`;
