// Settings → All agents, below the agents that Circus supports itself: the ones that the user added, and the way to one more.
const {fits} = require('find-text');
const {open} = require('links/index');
const findIcon = require('find-icons').providers;
const {shapeMark} = require('agents/icon');
const createAgentForm = require('own-agents/form');
const {lineOf} = require('own-agents/command');

/**
 * agents: see own-agents/client.js. icon(id): the mark of an agent. done: the mark of a finished one. isKnown(id): Circus has an agent
 * with this name. working(id): the names of the chats whose agent works now. settingsStep: see settings/index.js.
 */
module.exports = function createOwnAgentsSettings({agents,icon,done,isKnown,working,esc,settingsStep}) {
  const box = document.createElement('div');
  box.className = 'own-agents';
  box.innerHTML = `<div class="own-list"></div>
    <div class="own-add" hidden><div class="settings-head"><p>Circus installs these agents for itself. Most of them need an account at their maker.</p><button type="button" class="minibtn" data-own="type" title="Add an agent that is not in this list">Enter a command…</button></div>
      <div class="settings-card own-form" hidden><div class="settings-block"></div></div>
      <label class="find-field">${findIcon}<input type="text" data-search placeholder="Search agents" aria-label="Search agents" autocomplete="off" spellcheck="false"></label>
      <p role="status"></p><ul class="providers-list" aria-label="Agents to add"></ul></div>`;
  const [list,adding] = box.children,offers = adding.querySelector('ul'),status = adding.querySelector('[role=status]');
  const search = adding.querySelector('[data-search]'),typed = adding.querySelector('.own-form');
  // finish: leaves the page for a new agent. asks: the agent whose removal waits for a yes. form: the change of one agent.
  let finish,asks = '',form;
  const button = (action, id, label, title) => `<button type="button" class="minibtn" data-own="${action}" data-agent="${esc(id)}" title="${esc(title)}">${label}</button>`;
  const row = ({id,name,mark,note,actions,more = '',isBusy}) => `<li class="settings-line" tabindex="-1" data-row="${esc(id)}"><span class="own-who"><span class="own-mark">${mark}</span><span class="settings-what"><b>${esc(name)}</b><small>${note}</small></span></span><span>${actions}</span>${more && `<div class="settings-more">${more}</div>`}${isBusy ? '<div class="setup-progress"></div>' : ''}</li>`;
  const fault = ({was,reason}, name) => `<p class="settings-error" role="alert">${esc(name)} ${was === 'removing' ? 'is still here' : 'did not work'}: ${esc(reason)}</p>`;

  function question({id,name}) {
    const chats = working(id);
    return `<div class="launch-error login-card" role="alertdialog" aria-label="Remove ${esc(name)}"><strong>Remove ${esc(name)}?</strong>
      ${chats.length ? `<span>${chats.length === 1 ? '1 chat works' : `${chats.length} chats work`} with it now and stops: ${chats.slice(0,3).map(chat => `“${esc(chat)}”`).join(', ')}.</span>` : ''}<span>Its chats stay, and another agent can go on with them.</span>
      <div>${button('keep',id,'Cancel','Keep this agent')}${button('remove',id,'Remove',`Remove ${name} from Circus`)}</div></div>`;
  }
  function addedHtml(agent) {
    const {id,name,command,version,extension,update,work} = agent,isBusy = work && work.step !== 'failed';
    const note = isBusy ? work.step === 'removing' ? 'Circus removes it…' : 'Circus installs the new version…'
      : [version && esc(version),extension ? `From the extension ${esc(extension)}` : !version && `<span class="own-command">${esc(lineOf(command))}</span>`].filter(Boolean).join(' · ');
    const isOpen = asks === id || form?.id === id;
    return row({id,name,mark:agent.icon ? shapeMark(agent.icon) : icon(id),note,isBusy,
      actions:isBusy || isOpen || extension ? '' : (update ? button('add',id,'Update',`Install version ${update}`) : '') + button('edit',id,'Edit…',`Change the command, the name or the variables of ${name}`) + button('ask',id,'Remove…',`Remove ${name} from Circus`),
      more:form?.id === id ? '<div class="own-edit"></div>' : asks === id ? question(agent) : work?.step === 'failed' ? fault(work,name) : ''});
  }
  function listHtml() {
    const state = agents.state(),added = agents.agents();
    const head = `<div class="settings-head"><h3>Added agents</h3>${state === 'here' ? button('open','','Add an agent…','Choose one more agent, or enter a command') : ''}</div>`;
    if (state === 'old') return `${head}<p>To add more agents, this computer needs a newer Circus Core.</p>`;
    if (state === 'failed') return `${head}<p class="settings-error" role="alert">Circus cannot read the list of added agents: ${esc(agents.reason())}</p>`;
    const problems = agents.problems().map(({file,id,message}) => `<p class="settings-error" role="alert">${id ? `The agent ${esc(id)}` : 'The list'} in ${esc(file)} has a fault: ${esc(message)}</p>`).join('');
    return `${head}${problems}${added.length ? `<ul class="providers-list" aria-label="Added agents">${added.map(addedHtml).join('')}</ul>`
      : state === 'here' ? '<p>Circus can work with each agent that speaks ACP, the Agent Client Protocol. Many have it, such as Gemini CLI, Cline and Goose.</p>' : ''}`;
  }
  function offerHtml(offer) {
    const {id,name,vendor,description,website,program,way,isThere,work} = offer,isBusy = work && work.step !== 'failed';
    const action = isThere ? `<span class="setup-done" title="Added">${done}</span>`
      : program ? button('add',id,'Add',`Add ${program}`)
      : way ? button('add',id,'Install',way.kind === 'archive' && !way.checked ? `Install ${name}. Its maker gives no checksum for the download` : `Install ${name} for Circus`)
      : website ? button('site',id,'Website',`Install ${name} from ${website}, and then add it here`) : '';
    return row({id,name,mark:offer.icon ? `<img src="${esc(offer.icon)}" alt="" loading="lazy">` : icon(id),isBusy,
      note:isBusy ? program ? 'Circus starts it…' : 'Circus installs it. This can take some minutes…' : [vendor && vendor !== name && esc(vendor),program ? 'Found on this computer' : description && esc(description)].filter(Boolean).join(' · '),
      actions:isBusy ? '' : action,more:work?.step === 'failed' ? fault(work,name) : ''});
  }
  function offersHtml() {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    const found = agents.offers().list.filter(({name,vendor,description}) => fits([name,vendor,description].join(' '),words));
    // What is on the computer needs no installation.
    return found.sort((a, b) => !!b.program - !!a.program || a.name.localeCompare(b.name)).map(offerHtml).join('')
      || (words.length ? '<li class="provider-none">No agent has this name. If you have its command, enter it above.</li>' : '');
  }
  /** The new markup keeps the focus on the same button, or on its row, so that a second Enter starts nothing else. */
  function put(place, html) {
    if (place.shown === html) return;
    const active = place.contains(document.activeElement) ? document.activeElement : undefined,at = active?.closest('[data-row]')?.dataset.row,{own} = active?.dataset ?? {};
    place.innerHTML = place.shown = html;
    const slot = form && place.querySelector('.own-edit');
    if (slot) slot.append(form.box);
    if (!active) return;
    if (form?.box.contains(active)) return active.focus({preventScroll:true});
    const near = at ? `[data-row="${CSS.escape(at)}"]` : '';
    (place.querySelector(`${near} [data-own="${own}"]`) ?? (at && place.querySelector(near)) ?? place.querySelector('button'))?.focus({preventScroll:true});
  }
  function paint() {
    box.parentElement?.classList.toggle('adds-agent',!!finish);
    list.hidden = !!finish;
    adding.hidden = !finish;
    if (!finish) return put(list,listHtml());
    const {state,reason} = agents.offers();
    status.textContent = state === 'waiting' ? 'Circus reads the list of agents…' : state === 'failed' ? `The list of agents did not come: ${reason}` : '';
    status.className = state === 'failed' ? 'settings-error' : '';
    offers.hidden = state !== 'here';
    put(offers,state === 'here' ? offersHtml() : '');
  }
  function leaveAdding() {
    finish?.();
    finish = undefined;
    closeTyped();
    paint();
    list.querySelector('[data-own=open]')?.focus({preventScroll:true});
  }
  function openAdding() {
    search.value = '';
    finish = settingsStep(box,'Add an agent',leaveAdding);
    agents.readOffers();
    paint();
    search.focus();
  }
  function closeTyped() {
    typed.hidden = true;
    typed.firstElementChild.replaceChildren();
  }
  const isTaken = id => isKnown(id) || agents.agents().some(agent => agent.id === id);
  function openTyped() {
    typed.hidden = false;
    typed.firstElementChild.replaceChildren(createAgentForm({esc,isTaken,save:agents.save,leave(id) {
      if (id) return leaveAdding();
      closeTyped();
      adding.querySelector('[data-own=type]').focus();
    }}));
    typed.querySelector('input').focus();
  }
  function edit(id) {
    asks = '';
    form = {id,box:createAgentForm({esc,agent:agents.agents().find(agent => agent.id === id),isTaken,save:agents.save,leave() {
      form = undefined;
      paint();
      list.querySelector(`[data-row="${CSS.escape(id)}"] [data-own=edit]`)?.focus({preventScroll:true});
    }})};
    paint();
    form.box.querySelector('input').focus();
  }
  function ask(id) {
    asks = id;
    form = undefined;
    paint();
    list.querySelector('[data-own=keep]').focus();
  }
  function keep() {
    const id = asks;
    asks = '';
    paint();
    list.querySelector(`[data-row="${CSS.escape(id)}"] [data-own=ask]`)?.focus({preventScroll:true});
  }
  const acts = {
    open:openAdding,type:openTyped,edit,ask,keep,
    add:id => agents.add(id),
    remove(id) {
      asks = '';
      agents.remove(id);
    },
    site:id => open(agents.offers().list.find(offer => offer.id === id).website,true)
  };
  box.addEventListener('click',({target}) => {
    const {own,agent} = target.closest('button')?.dataset ?? {};
    if (own) acts[own](agent);
  });
  search.addEventListener('input',() => put(offers,offersHtml()));
  box.addEventListener('keydown',event => {
    if (event.key !== 'Escape' || !finish && !asks) return;
    event.stopPropagation();
    if (finish) leaveAdding();
    else keep();
  });
  return {box,paint};
};
