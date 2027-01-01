// The choice of the service that searches, and the services with their keys below it. The form of a key unfolds in the
// row of its service.
const createKeyForm = require('./key-form');
const createCredit = require('./credit');

/** run(...words): runs `circus search-services` with these words. */
module.exports = function createPage({kit,run}) {
  const {menu,pickValue,esc} = kit,box = document.createElement('div');
  box.className = 'web-search';
  box.innerHTML = `<h2>Web search</h2>
    <p>Your agents search the web and pictures with <code>circus websearch</code>. A search service answers them, with your own key.</p>
    <div class="search-services">
      <div class="settings-card"><div class="settings-row"><span id="searchWith">Search with</span><div><button class="minibtn settings-pick" aria-labelledby="searchWith" title="The service that searches"></button></div></div></div>
      <p class="settings-foot" data-note></p><p class="settings-error" role="alert"></p>
      <div class="settings-head"><h3>Services</h3></div>
      <ul class="settings-agents"></ul>
    </div>`;
  const find = query => box.querySelector(query),chooser = find('.settings-pick'),list = find('ul'),parts = find('.search-services');
  // The answer of the core, and the service in the form.
  let state = {used:null,services:[]},edited = null;
  const credit = createCredit(kit,{changed:() => paint()});
  const form = createKeyForm(kit,{save:async (id, key) => {state = await run('connect',id,'--key',key)},leave:closeForm});

  const ready = () => state.services.filter(({isReady}) => isReady);
  const say = text => {find('.settings-error').textContent = text};
  const button = (action, {id,name}, label, hint) => `<button class="minibtn" data-${action}="${id}" title="${esc(`${hint} ${name}`)}">${label}</button>`;

  function drawService(service) {
    const {name,about,isReady} = service;
    const actions = edited?.id === service.id ? '' : isReady
      ? button('edit',service,'Edit','Change the key of') + button('forget',service,'Remove','Forget the key of')
      : button('edit',service,'Set up','Set up');
    return `<li class="settings-line" data-service="${service.id}"><span class="settings-what"><b>${esc(name)}</b><small>${esc(about)}</small>${credit.draw(service)}</span><div>${actions}</div></li>`;
  }
  function describeUse(used) {
    if (!state.services.length) return '';
    if (!used) return 'Your agents cannot search the web. Set up a service below.';
    if (used.hasPictures) return '';
    const other = ready().find(({hasPictures}) => hasPictures);
    return `${used.name} finds no pictures${other ? `, so ${other.name} finds them` : ''}.`;
  }
  function paint() {
    const used = ready().find(({id}) => id === state.used),names = ready().map(({name}) => esc(name));
    chooser.innerHTML = pickValue(esc(used?.name ?? 'Nobody'),used ? names : ['Nobody']);
    chooser.disabled = !used;
    const note = describeUse(used);
    find('[data-note]').textContent = note;
    find('[data-note]').hidden = !note;
    // A new list takes the focus from its button.
    const {edit,forget} = list.contains(document.activeElement) ? document.activeElement.dataset : {},focused = edit ?? forget;
    // The form stays one element, so that what the user typed stays while the list draws again.
    const typing = form.box.contains(document.activeElement) && document.activeElement;
    list.innerHTML = state.services.map(drawService).join('');
    form.box.hidden = !edited;
    if (edited) {
      const more = Object.assign(document.createElement('div'),{className:'settings-more'});
      more.append(form.box);
      list.querySelector(`[data-service="${edited.id}"]`).append(more);
      typing && typing.focus();
    }
    if (focused) focus(focused);
  }
  const focus = id => list.querySelector(`[data-edit="${id}"]`)?.focus();
  async function change(...words) {
    say('');
    try {
      state = await run(...words);
      paint();
    } catch (error) {
      say(error.message);
    }
  }
  const loadCredit = options => credit.load(() => run('credit'),options);
  function closeForm() {
    const {id} = edited;
    edited = null;
    paint();
    if (ready().length) loadCredit({isNew:true});
    focus(id);
  }
  chooser.onclick = () => menu({anchor:chooser,width:260,items:ready().map(({id,name}) => ({name,current:id === state.used,id})),
    onPick:({id}) => change('use',id)});
  list.onclick = ({target}) => {
    const {edit,forget} = target.closest('button')?.dataset ?? {};
    if (forget) change('forget',forget);
    if (!edit) return;
    edited = state.services.find(({id}) => id === edit);
    paint();
    form.open(edited);
  };
  return {name:'Web search',icon:'Globe',box,async paint() {
    // The agents and other windows can change it too.
    await change('show');
    if (ready().length) loadCredit();
  }};
};
