// Settings → Memory: the records that come with a message.
const {create} = require('memory/dom');
const createRecall = require('memory/recall-settings');

/**
 * source: see settings/source.js. The others: see memory/recall-settings.js.
 */
module.exports = function createMemorySettings({source,ask,projects,textField,Pop,esc,toast,settingsStep}) {
  const box = create('div',{className:'settings-memory'});
  box.innerHTML = `<h2>Memory</h2>
    <p>Agents store what a later chat needs. You see the records of a chat in its side panel, under Memory. Each project has a memory for its own agents. All agents read the global one.</p>`;
  const recall = createRecall({ask,projects,textField,esc,Pop,settingsStep,settings:source.settings,turn:isOn => change({memory_recall:isOn})});
  box.querySelector('p').after(recall.box);
  function change(settings) {
    source.changeSettings({...structuredClone(source.settings()),...settings}).catch(error => {
      toast('The settings were not saved: ' + error.message);
      recall.paint();
    });
  }
  return {id:'memory',group:'Chat',name:'Memory',icon:'Notebook',box,paint:recall.paint,shown:recall.shown,known:() => !!source.settings()};
};
module.exports.css = createRecall.css + `
#settings .settings-memory :is(p,h3,label) {font:var(--font-body)}
#settings .settings-memory h2 {font:var(--font-title)}
#settings .settings-memory h3 {font-weight:var(--strong,600)}
#settings .settings-memory [hidden] {display:none}
`;
