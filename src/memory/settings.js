// Settings → Memory: the records that come with a message, and which projects can use the personal part of the memory.
const {create} = require('memory/dom');
const createRecall = require('memory/recall-settings');

/**
 * projects(): {all(), allow(id, isOn)} of the sidebar, see sidebar/personal-memory.js. source: see settings/source.js.
 * ask(), Pop: see memory/recall-settings.js.
 */
module.exports = function createMemorySettings({source,projects,ask,Pop,esc,toast,settingsStep}) {
  const box = create('div',{className:'settings-memory'});
  box.innerHTML = `<h2>Memory</h2>
    <p>Agents store what a later chat needs. You see the records of a chat in its side panel, under Memory.</p>
    <h3>Who reads your personal records</h3>
    <p>They are about you and not about one project. An agent that reads a record sends its text to the service of its model.</p>
    <p class="nowhere">This needs a newer Circus Core.</p>
    <div class="memory-readers"></div>`;
  const recall = createRecall({ask,esc,Pop,settingsStep,settings:source.settings,turn:isOn => change({memory_recall:isOn})});
  box.querySelector('p').after(recall.box);
  const readers = box.querySelector('.memory-readers'),alone = () => source.settings()?.personal_memory_without_project;
  const rowHtml = (id, name, {by,depth = 0}) => `<label class="settings-switch" style="--depth:${depth}"${by && by.id !== id ? ` title="${esc(by.name)} gives it to this project"` : ''}><input type="checkbox" data-reader="${esc(id)}" ${by ? 'checked' : ''} ${by && by.id !== id ? 'disabled' : ''}><span>${esc(name)}</span></label>`;
  function paint() {
    recall.paint();
    const isKnown = alone() !== undefined,focused = box.contains(document.activeElement) && document.activeElement.dataset.reader;
    box.querySelector('.nowhere').hidden = isKnown;
    readers.innerHTML = !isKnown ? '' : (projects()?.all() ?? []).map(project => rowHtml(project.id,project.name,project)).join('') + rowHtml('','Chats without a project',{by:alone() && {id:''}});
    if (focused !== false) readers.querySelector(`[data-reader="${CSS.escape(focused)}"]`)?.focus();
  }
  const allowAlone = isOn => change({personal_memory_without_project:isOn});
  function change(settings) {
    source.changeSettings({...structuredClone(source.settings()),...settings}).catch(error => {
      toast('The settings were not saved: ' + error.message);
      paint();
    });
  }
  readers.onchange = ({target}) => {
    const {reader} = target.dataset;
    if (!reader) return allowAlone(target.checked);
    projects().allow(reader,target.checked);
    paint();
  };
  return {id:'memory',group:'Chat',name:'Memory',icon:'Notebook',box,paint,shown:recall.shown,known:() => !!source.settings(),allowAlone};
};
module.exports.css = createRecall.css + `
#settings .settings-memory :is(p,h3,label) {font:var(--font-body)}
#settings .settings-memory h2 {font:var(--font-title)}
#settings .settings-memory h3 {font-weight:600}
#settings .settings-memory [hidden] {display:none}
.memory-readers {display:grid}
.memory-readers label {padding-left:calc(var(--depth) * 24px)}
.memory-readers label:has(:disabled) {opacity:.6;cursor:default}
`;
