// Settings → Work summaries: one switch, the size of a part of long work, the prompt for all agents, and for
// each agent the model that writes.
const DEFAULT_LEVEL = 'low';
const PART_SIZES = [10,20,50];

const textField = (label, name) => `<label class="settings-field"><span>${label}</span><textarea data-field="${name}" rows="3" spellcheck="false"></textarea></label>`;

/** agents: {list(), learn(id)}. pickers: the menus of models and levels that the composer has too. */
module.exports = function createSummarySettings({source,agents,Pop,pickers,harnessIcon,chevron,esc,toast}) {
  const box = document.createElement('div');
  box.innerHTML = `<h2>Work summaries</h2>
    <p>A small model writes one line about each finished block of work. The chat and History show the line as the heading of the steps.</p>
    <label class="settings-switch"><input type="checkbox" data-field="enabled">Summarize finished work</label>
    <p>Work without a line gets one when its part of the chat opens, the newest first. The work goes to the model of the same agent and costs tokens. Off hides the lines and keeps them.</p>
    <div class="settings-parts"><div class="settings-agent"><span class="who">Split long work</span><button class="minibtn" data-do="part"><span></span>${chevron()}</button></div>
      <p>Work with more calls gets a line for each part of this size, also while the agent works. Parts with a line keep their size.</p></div>
    <h3>Prompt</h3>
    ${textField('For all agents','prompt')}
    <div class="settings-actions"><button class="minibtn" data-do="default">Use the default</button></div>
    <h3>Agents</h3>
    <ul class="settings-agents"></ul>`;
  const find = (query, inside = box) => inside.querySelector(query);
  const rows = new Map(),learning = new Set();
  const summaries = () => source.settings().summaries;
  const agentOf = id => agents.list().find(agent => agent.id === id);

  function change(edit) {
    const settings = structuredClone(source.settings());
    edit(settings.summaries);
    source.changeSettings(settings).catch(error => toast(`The settings were not saved: ${error.message}`));
  }
  const changeAgent = (id, choice) => change(({agents:choices}) => {
    choices[id] = {effort:DEFAULT_LEVEL,prompt:null,...choices[id],...choice};
  });

  // The row stays while its texts change, so that a click or a caret in it is never lost.
  function createRow(id, name) {
    const row = document.createElement('li');
    row.innerHTML = `<div class="settings-agent"><span class="who">${harnessIcon(id)}<span>${esc(name)}</span></span>
        <button class="minibtn" data-do="model"><span></span>${chevron()}</button>
        <button class="minibtn" data-do="level"><span></span>${chevron()}</button>
        <button class="minibtn" data-do="own"></button></div>
      ${textField('Only for '+esc(name),'own')}`;
    find('[data-do=model]',row).onclick = event => pickModel(id,event.currentTarget);
    find('[data-do=level]',row).onclick = event => pickLevel(id,event.currentTarget);
    find('[data-do=own]',row).onclick = () => toggleOwn(id,row);
    keepText(find('textarea',row),text => changeAgent(id,{prompt:text || commonPrompt()}));
    find('.settings-agents').append(row);
    rows.set(id,row);
    return row;
  }
  function paintRow({id,name,models}) {
    const row = rows.get(id) ?? createRow(id,name),choice = summaries().agents[id];
    const model = find('[data-do=model]',row),level = find('[data-do=level]',row),own = find('[data-do=own]',row);
    const known = models.find(({key}) => key === choice?.model);
    model.firstChild.textContent = learning.has(id) ? 'Loading…' : choice ? known?.id ?? choice.model : models.length ? 'Choose a model' : 'Automatic';
    model.title = choice ? choice.model : models.length ? 'This agent has no small model' : 'A small model, chosen when the agent starts';
    model.disabled = learning.has(id);
    level.hidden = own.hidden = !choice;
    level.firstChild.textContent = choice?.effort ?? '';
    level.title = 'Reasoning';
    own.textContent = choice?.prompt ? 'Use the common prompt' : 'Own prompt';
    find('.settings-field',row).hidden = !choice?.prompt;
    showText(find('textarea',row),choice?.prompt ?? '');
  }
  const commonPrompt = () => summaries().prompt ?? source.defaultPrompt();
  function showText(field, text) {
    if (field !== document.activeElement) field.value = text;
  }
  // An empty text stands for the one that applies without it, so the field shows that one again.
  function keepText(field, save) {
    field.onchange = () => {
      save(field.value.trim());
      field.value = field.dataset.field === 'own' ? field.value.trim() || commonPrompt() : commonPrompt();
    };
  }
  function toggleOwn(id, row) {
    const own = !summaries().agents[id].prompt;
    changeAgent(id,{prompt:own ? commonPrompt() : null});
    if (own) find('textarea',row).focus();
  }

  async function learn(id) {
    learning.add(id);
    paint();
    try { await agents.learn(id); }
    catch (error) { toast(error.message); }
    learning.delete(id);
    paint();
  }
  async function pickModel(id, anchor) {
    if (!agentOf(id).models.length) await learn(id);
    const {models,recent,levels} = agentOf(id),choice = summaries().agents[id];
    if (!models.length || !anchor.offsetParent) return;
    Pop.open({anchor,align:'right',view:pickers.model({models,recent,current:choice?.model,pick(model) {
      const offered = levels(model),effort = choice?.effort;
      changeAgent(id,{model,...(offered.length && !offered.includes(effort) && {effort:offered.includes(DEFAULT_LEVEL) ? DEFAULT_LEVEL : offered[0]})});
    }})});
  }
  async function pickLevel(id, anchor) {
    if (!agentOf(id).models.length) await learn(id);
    const {model,effort} = summaries().agents[id],levels = agentOf(id).levels(model);
    if (!levels.length || !anchor.offsetParent) return;
    Pop.open({anchor,align:'right',view:pickers.level({levels,normal:DEFAULT_LEVEL,level:effort,set:effort => changeAgent(id,{effort})})});
  }

  const partName = size => `Every ${size} calls`;
  find('[data-do=part]').onclick = ({currentTarget:anchor}) => {
    const size = summaries().part_size;
    Pop.open({anchor,width:160,align:'right',items:PART_SIZES.map(value => ({name:partName(value),current:value === size,check:value === size,value})),
      onPick:({value}) => change(settings => { settings.part_size = value; })});
  };
  find('[data-field=enabled]').onchange = event => change(settings => { settings.enabled = event.target.checked; });
  find('[data-do=default]').onclick = () => change(settings => { settings.prompt = null; });
  keepText(find('[data-field=prompt]'),text => change(settings => {
    settings.prompt = text && text !== source.defaultPrompt() ? text : null;
  }));
  function paint() {
    const {enabled,prompt,part_size:size} = summaries();
    find('[data-field=enabled]').checked = enabled;
    // An older agent host has no parts.
    find('.settings-parts').hidden = !size;
    find('[data-do=part] span').textContent = partName(size);
    find('[data-do=part]').title = 'The size of a part';
    showText(find('[data-field=prompt]'),commonPrompt());
    find('[data-do=default]').disabled = prompt === null;
    agents.list().forEach(paintRow);
  }
  return {id:'summaries',group:'Chat',name:'Work summaries',icon:'Document text',box,paint};
};
