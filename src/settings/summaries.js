// Settings → Work summaries: one switch, the size of a part of long work, the prompt for all agents, and for
// each agent the model that writes.
const {createExamples} = require('settings/examples');
const DEFAULT_LEVEL = 'low';
const PART_SIZES = [10,20,50],SAMPLE_CALLS = 100;
// Lines of invented work with SAMPLE_CALLS calls: one for each 10 of them.
const LINES = ['Read the code','Found the cause','Wrote a test','Changed prices','Fixed rounding','Ran the tests','Built the page','Checked the page','Updated the docs','Made the commit'];
const partLines = size => Array.from({length:Math.ceil(SAMPLE_CALLS / size)},(_,at) => LINES[Math.min(LINES.length,Math.ceil((at + 1) * size / 10)) - 1]);

const fieldHtml = (label, name) => `<label class="settings-field"><span>${label}</span><textarea data-field="${name}" rows="3" spellcheck="false"></textarea></label>`;

/** agents: see agent-menus.js. groupHtml, partHtml: see work-group/group.js. */
module.exports = function createSummarySettings({source,agents,groupHtml,partHtml,harnessIcon,chevron,esc,toast,textField}) {
  const box = document.createElement('div');
  box.innerHTML = `<h2>Work summaries</h2>
    <p>A small model writes one line about each finished block of work. The chat and History show the line as the heading of the steps.</p>
    <div class="settings-card"><div class="settings-block"><div data-place="enabled"></div></div></div>
    <p class="settings-foot">Work without a line gets one when its part of the chat opens, the newest first. The work goes to the model of the same agent and costs tokens. Off hides the lines and keeps them.</p>
    <div class="settings-parts"><div class="settings-card"><div class="settings-block"><div data-place="parts"></div></div></div>
      <p class="settings-foot">Work with more calls gets a line for each part of this size, also while the agent works. Parts with a line keep their size.</p></div>
    <div class="settings-head"><h3>Prompt</h3><button class="minibtn" data-do="default">Use the default</button></div>
    <div class="settings-card"><div class="settings-block">${fieldHtml('For all agents','prompt')}</div></div>
    <h3>Agents</h3>
    <ul class="settings-agents"></ul>`;
  const find = (query, inside = box) => inside.querySelector(query);
  const rows = new Map(),learning = new Set();
  const summaries = () => source.settings().summaries;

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
      ${fieldHtml('Only for '+esc(name),'own')}`;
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
    textField(field);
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

  function pick(open, id, anchor, save) {
    const {model,effort} = summaries().agents[id] ?? {};
    open({agent:id,anchor,model,level:effort,normal:DEFAULT_LEVEL,pick:save,loading(isOn) {
      learning[isOn ? 'add' : 'delete'](id);
      paint();
    }}).catch(error => toast(error.message));
  }
  const pickModel = (id, anchor) => pick(agents.pickModel,id,anchor,({model,level}) => changeAgent(id,{model,...(level && {effort:level})}));
  const pickLevel = (id, anchor) => pick(agents.pickLevel,id,anchor,effort => changeAgent(id,{effort}));

  const workOf = (text, duration, parts = '') => groupHtml({summary:text,duration,rows:parts,open:!!parts});
  const enabled = createExamples({label:'Finished work in the chat',place:'chat',options:() => [
    {value:true,name:'With a summary',html:workOf('Built the pricing page and fixed the yearly total','6m 12s')},
    {value:false,name:'Without a summary',html:groupHtml({heading:'Worked for 6m 12s',rows:''})}
  ],choose:value => change(settings => { settings.enabled = value; })});
  find('[data-place=enabled]').replaceWith(enabled.box);
  // The size can be one that the menu of an earlier version had.
  let parts,sizes = '';
  function drawParts(size) {
    const all = [...new Set([...PART_SIZES,size])].sort((one,other) => one - other);
    if (sizes !== all.join()) {
      sizes = all.join();
      const next = createExamples({label:`Long work with ${SAMPLE_CALLS} calls`,place:'chat',width:180,
        options:all.map(value => ({value,name:`Every ${value} calls`,
          html:workOf('Fixed the prices','',partLines(value).map(line => partHtml({line,duration:'',rows:''})).join(''))})),
        choose:value => change(settings => { settings.part_size = value; })});
      (parts?.box ?? find('[data-place=parts]')).replaceWith(next.box);
      parts = next;
    }
    parts.show(size);
  }
  find('[data-do=default]').onclick = () => change(settings => { settings.prompt = null; });
  keepText(find('[data-field=prompt]'),text => change(settings => {
    settings.prompt = text && text !== source.defaultPrompt() ? text : null;
  }));
  function paint() {
    const {enabled:isOn,prompt,part_size:size} = summaries();
    enabled.show(isOn);
    // An older agent host has no parts.
    find('.settings-parts').hidden = !size;
    if (size) drawParts(size);
    showText(find('[data-field=prompt]'),commonPrompt());
    find('[data-do=default]').disabled = prompt === null;
    agents.list().forEach(paintRow);
  }
  return {id:'summaries',group:'Chat',name:'Work summaries',icon:'Document text',box,paint};
};
