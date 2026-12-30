// The dialog of the first start, when no agent is on the computer. The user installs one there, or skips it. The free space
// below is as high as the log, so the title and the rows do not move when the log comes.
const openModal = require('modal');
const createList = require('agents/setup-list');
const createLog = require('agents/setup-log');

/** start(): the user begins the first chat. The rest is that of setup-list.js. */
module.exports = function createSetupDialog({source,start,...parts}) {
  const dialog = document.createElement('dialog'),card = document.createElement('div');
  dialog.className = 'setup-dialog';
  dialog.setAttribute('aria-labelledby','setupTitle');
  card.className = 'prompt';
  card.innerHTML = `<h2 id="setupTitle">Install an agent</h2><p>An agent does the work in your chats. Open a row to see its command.</p>
    <div class="actions"><button type="button" title="Close this. You find the list in Settings → Agents">Skip</button><button type="button">Start a chat</button></div>`;
  const list = createList({source,...parts,opened:id => log.show(id),started(id) {
    paint();
    // In a low window the log takes its place from the list.
    log.box.addEventListener('transitionend',() => list.rowOf(id)?.scrollIntoView({block:'nearest'}),{once:true});
  }});
  const log = createLog({source,isNear:list.hasFocus});
  const [skip,begin] = card.querySelectorAll('.actions button');
  card.querySelector('.actions').before(list.box,log.box);
  dialog.append(card,Object.assign(document.createElement('div'),{className:'setup-rest'}));
  document.body.append(dialog);
  function paint() {
    if (!dialog.open) return;
    // The log reads which row has the focus before the list draws it again.
    log.paint();
    list.paint();
    dialog.classList.toggle('logged',log.box.classList.contains('open'));
    const isReady = source.list().some(({step}) => step === 'ready');
    begin.disabled = !isReady;
    begin.title = isReady ? 'Open the first chat' : 'Install an agent first';
  }
  skip.onclick = () => dialog.close();
  begin.onclick = () => {
    dialog.close();
    start();
  };
  // Also Escape closes it.
  dialog.addEventListener('close',() => source.skip?.());
  return {paint,open() {
    openModal(dialog);
    // The state is there at once. Only a later change moves.
    dialog.classList.add('still');
    paint();
    requestAnimationFrame(() => requestAnimationFrame(() => dialog.classList.remove('still')));
    list.rows.querySelector('[data-setup=install]')?.focus();
  }};
};
