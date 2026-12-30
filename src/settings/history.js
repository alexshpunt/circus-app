// Settings → History: which other chats an agent can read. The agent host decides it for `hc history`.
const pickValue = require('settings/pick');
const READS = [
  {value:'own',name:'Only its own chat',words:'An agent finds only what happened in its own chat, also what its context lost.'},
  {value:'project',name:'Chats of its project',words:'An agent also finds the other chats of its project, with the archive and the closed ones.'},
  {value:'all',name:'All chats',words:'An agent finds the chats of all projects. A private project stays closed for agents of other projects.'}
];

/** privateNames: gives the names of the private projects. */
module.exports = function createHistorySettings({source,privateNames,Pop,toast}) {
  const box = document.createElement('div');
  box.className = 'settings-history';
  box.innerHTML = `<h2>History</h2>
    <p>Circus keeps all messages and steps of each chat. An agent can search them and open a step.</p>
    <div class="settings-row"><span id="historyReads">Agents can read</span><div><button class="minibtn settings-pick" data-pick aria-labelledby="historyReads" aria-haspopup="menu" title="Which chats an agent can read"></button></div></div>
    <p data-words></p>
    <p data-private></p>
    <p class="nowhere"></p>`;
  const $ = name => box.querySelector(`[data-${name}]`),row = box.querySelector('.settings-row');
  const chosen = () => source.settings()?.agents_read;

  function paint() {
    const reads = READS.find(({value}) => value === chosen());
    row.hidden = $('words').hidden = !reads;
    box.querySelector('.nowhere').textContent = reads ? '' : 'This needs a newer Circus Core.';
    $('private').hidden = reads?.value !== 'all';
    if (!reads) return;
    $('pick').innerHTML = pickValue(reads.name,READS.map(({name}) => name));
    $('words').textContent = reads.words;
    const names = privateNames();
    $('private').textContent = (names.length ? `Private now: ${names.join(', ')}.` : 'No project is private.')+' The menu of a project in the sidebar changes this.';
  }
  function choose(value) {
    source.changeSettings({...structuredClone(source.settings()),agents_read:value}).catch(error => {
      toast(`The settings were not saved: ${error.message}`);
      paint();
    });
    $('pick').focus();
  }
  $('pick').onclick = () => Pop.open({anchor:$('pick'),width:240,onPick:row => row.run(),
    items:READS.map(({value,name}) => ({name,current:value === chosen(),run:() => choose(value)}))});
  return {id:'history',group:'Chat',name:'History',icon:'History',box,paint};
};
module.exports.css = `
#settings .settings-history :is(p,.settings-row,.minibtn) {font:var(--font-body)}
#settings .settings-history h2 {font:var(--font-title)}
`;
