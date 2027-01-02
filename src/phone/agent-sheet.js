// The agent, its model and its level on a phone: one button below the message field, and one sheet with all three. The plates of the
// computer stay in the page, and the button shows what they say.
const {harnessIcon} = require('agents/icon');
const escape = text => String(text).replace(/[&<>"]/g,char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[char]);

/**
 * row: the row below the field. plates: {agent, model, level}, the ones of the computer.
 * agents(): the agents that the user can choose. agent(): the chosen one. changeAgent(agent). models(agent): its models.
 * modelMenu({stays}): see models/picker.js. model(): the key of the chosen one. levelChoice(): see models/levels.js.
 * Returns paint(), which every change of these calls.
 */
module.exports = function createAgentSheet({Pop,row,plates,agents,agent,changeAgent,models,modelMenu,model,levelChoice}) {
  const button = Object.assign(document.createElement('button'),{className:'chip phone-choice',title:'Agent, model and level'});
  row.append(button);
  let root,menu,listed,levels;
  const isOpen = () => root?.isConnected && Pop.isOpen() && Pop.anchor === button;

  function paintAgents() {
    const chosen = agent(),isBusy = plates.agent.disabled,place = root.querySelector('.sheet-agents');
    place.innerHTML = agents().map(({id,name}) => `<button type="button" role="radio" aria-checked="${id === chosen.id}" data-agent="${escape(id)}"
      title="${escape(name)}" ${isBusy && id !== chosen.id ? 'disabled' : ''}><span aria-hidden="true">${harnessIcon(id)}</span><span>${escape(name)}</span></button>`).join('');
    const note = root.querySelector('.sheet-note');
    note.hidden = !isBusy;
    note.textContent = isBusy ? plates.agent.title : '';
  }
  function paintModels() {
    const chosen = agent(),all = models(chosen) ?? [],place = root.querySelector('.sheet-models'),list = [chosen.id,...all.map(({key}) => key)].join('\n');
    if (list !== listed) {
      listed = list;
      // The sheet only grows, so that the agents do not jump away from the finger.
      place.style.minHeight = place.offsetHeight + 'px';
      menu = all.length ? modelMenu({stays:true}) : undefined;
      if (menu) menu.mount(place);
      else place.innerHTML = `<p class="sheet-note">${escape(chosen.name)} has not told its models.</p>`;
    }
    menu?.choose(model());
  }
  function paintLevels() {
    const choice = levelChoice(),place = root.querySelector('.sheet-level');
    levels = choice;
    place.hidden = !choice.level || choice.levels.length < 2;
    if (place.hidden) return;
    const html = `<div class="pop-head">Level${choice.level === choice.normal ? ' · default' : ''}</div>
      <div class="sheet-levels" role="radiogroup" aria-label="Level">${choice.levels.map(name => `<button type="button" role="radio"
        aria-checked="${name === choice.level}" data-level="${escape(name)}" title="${escape(name)}${name === choice.normal ? ' · default' : ''}">${escape(name)}</button>`).join('')}</div>`;
    const before = place.querySelector('.sheet-levels')?.scrollLeft ?? 0;
    place.innerHTML = html;
    const scale = place.querySelector('.sheet-levels');
    scale.scrollLeft = before;
    scale.querySelector('[aria-checked=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function paintSheet() {
    paintAgents();
    paintModels();
    paintLevels();
  }
  const view = {
    className:'agent-sheet',
    mount(element) {
      root = element;
      listed = undefined;
      // The rows of the models have the look of their menu.
      root.classList.add('choice');
      root.setAttribute('aria-label',button.title);
      root.innerHTML = `<div class="sheet-agents" role="radiogroup" aria-label="Agent"></div><p class="sheet-note" role="status"></p>
        <div class="sheet-models models"></div><div class="sheet-level"></div>`;
      root.querySelector('.sheet-agents').onclick = event => {
        const id = event.target.closest('button:enabled')?.dataset.agent,next = agents().find(agent => agent.id === id);
        if (next && id !== agent().id) changeAgent(next);
      };
      root.querySelector('.sheet-level').onclick = event => {
        const level = event.target.closest('[data-level]')?.dataset.level;
        if (level && level !== levels.level) levels.set(level);
      };
      paintSheet();
    },
    key:event => menu?.key(event) ?? false
  };
  button.onclick = () => Pop.open({anchor:button,view});

  return function paint() {
    const {id,name} = agent(),model = plates.model.textContent,level = plates.level.textContent;
    button.innerHTML = `${harnessIcon(id)}<span class="name">${escape(model || name)}</span>${level ? `<span class="more">· ${escape(level)}</span>` : ''}`;
    button.setAttribute('aria-label',[name,model,level].filter(Boolean).join(', '));
    if (isOpen()) paintSheet();
  };
};
