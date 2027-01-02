// Settings → History: which other chats an agent can read, and the histories of the deleted chats. The agent host decides
// the first for `circus history` and keeps the second.
const pickValue = require('settings/pick'),createDialog = require('prompt-dialog');
const READS = [
  {value:'own',name:'Only its own chat',words:'An agent finds only what happened in its own chat, also what its context lost.'},
  {value:'project',name:'Chats of its project',words:'An agent also finds the other chats of its project, with the archive and the closed ones.'},
  {value:'all',name:'All chats',words:'An agent finds the chats of all projects. A private project stays closed for agents of other projects.'}
];

// Agents close many helpers, so the list grows by this number.
const SHOWN = 20;
/** The host clears its file for some seconds, or longer when the disk is full. */
const LOOK_AGAIN_MS = 2000;

/** sidebar: gives the sidebar of the window, which knows the chats. A page without one has no deleted chats. */
module.exports = function createHistorySettings({source,sidebar,Pop,esc,toast,harnessIcon,trash}) {
  const box = document.createElement('div');
  box.className = 'settings-history';
  box.innerHTML = `<h2>History</h2>
    <p>Circus keeps all messages and steps of each chat. An agent can search them and open a step.</p>
    <div class="settings-card history-reads"><div class="settings-row"><span class="settings-what"><span id="historyReads">Agents can read</span><small data-words></small></span><div><button class="minibtn settings-pick" data-pick aria-labelledby="historyReads" aria-haspopup="menu" title="Which chats an agent can read"></button></div></div></div>
    <p class="settings-foot" data-private></p>
    <p class="nowhere"></p>
    <section data-kept><h3>Deleted chats</h3><p class="settings-foot" data-none>No deleted chats. A chat that you delete comes here, and its history stays.</p>
    <p class="settings-foot" data-about>Their histories stay until you delete them here. The helpers that agents closed are here too.</p>
    <p role="status" data-clearing></p>
    <ul class="settings-agents" data-chats></ul><button class="minibtn" data-more>Show more</button></section>
    <dialog aria-labelledby="heading"></dialog>`;
  const dialog = box.querySelector('dialog'),show = createDialog(dialog);
  const kept = () => sidebar()?.history;
  let limit = SHOWN,nextLook;
  const $ = name => box.querySelector(`[data-${name}]`),row = box.querySelector('.history-reads');
  const chosen = () => source.settings()?.agents_read;

  function paint() {
    paintReads();
    paintChats();
    kept()?.ask(paintChats);
    paintClearing();
  }
  async function paintClearing() {
    clearTimeout(nextLook);
    const isClearing = await kept()?.isClearing();
    $('clearing').hidden = !isClearing;
    $('clearing').textContent = isClearing ? 'A deleted history is out of all lists. Circus still removes the rest of its text from the disk.' : '';
    clearTimeout(nextLook);
    if (isClearing && box.checkVisibility()) nextLook = setTimeout(paintClearing,LOOK_AGAIN_MS);
  }
  function paintReads() {
    const reads = READS.find(({value}) => value === chosen());
    row.hidden = !reads;
    box.querySelector('.nowhere').textContent = reads ? '' : 'This needs a newer Circus Core.';
    $('private').hidden = reads?.value !== 'all';
    if (!reads) return;
    $('pick').innerHTML = pickValue(reads.name,READS.map(({name}) => name));
    $('words').textContent = reads.words;
    const names = sidebar()?.privateProjects() ?? [];
    $('private').textContent = (names.length ? `Private now: ${names.join(', ')}.` : 'No project is private.')+' The menu of a project in the sidebar changes this.';
  }
  function choose(value) {
    source.changeSettings({...structuredClone(source.settings()),agents_read:value}).catch(error => {
      toast(`The settings were not saved: ${error.message}`);
      paint();
    });
    $('pick').focus();
  }
  const dayOf = time => new Date(time).toLocaleDateString('en',{day:'numeric',month:'short',...(new Date(time).getFullYear() !== new Date().getFullYear() && {year:'numeric'})});
  // The list can come again while the user is in it.
  function paintChats() {
    $('kept').hidden = !kept();
    if (!kept()) return;
    const held = box.contains(document.activeElement) && document.activeElement.closest('[data-do]');
    const place = held && {id:held.closest('li').dataset.chat,action:held.dataset.do},all = kept().chats();
    $('none').hidden = all.length > 0;
    $('about').hidden = !all.length;
    $('more').hidden = all.length <= limit;
    $('chats').innerHTML = all.slice(0,limit).map(({id,name,harness,project,at,isDeleted,size}) => {
      const about = [project,at && `${isDeleted ? 'deleted' : 'closed'} ${dayOf(at)}`,size].filter(Boolean).join(' · '),title = esc(name);
      return `<li data-chat="${esc(id)}"><div class="settings-agent"><span class="who">${harnessIcon(harness)}<span>${title}</span></span><span class="kept">${esc(about)}</span>
        <button class="minibtn" data-do="open" title="Read ${title}">Open</button><button class="minibtn" data-do="restore" title="Restore ${title} to the sidebar">Restore</button><button class="icon-button" data-do="erase" title="Delete the history of ${title}" aria-label="Delete the history of ${title}">${trash}</button></div></li>`;
    }).join('');
    if (place) [...$('chats').children].find(({dataset}) => dataset.chat === place.id)?.querySelector(`[data-do=${place.action}]`).focus();
  }
  // The row that takes the place of the one that went gets the focus.
  function withoutChat(at, action) {
    paintChats();
    const rows = [...box.querySelectorAll(`[data-do=${action}]`)];
    (rows[Math.min(at,rows.length-1)] ?? $('pick')).focus();
  }
  async function askToErase(chat, at, isAgain) {
    const forks = await kept().forks(chat.id),opens = forks.filter(({closed}) => !closed).length;
    show('Delete the history of '+chat.name,`${isAgain ? '<p>The forks of this chat changed. Nothing is deleted yet.</p>' : ''}
      <p>You and your agents cannot read or restore it after that. The agent keeps its own copy of the session.</p>
      ${forks.length ? `<p>${forks.length === 1 ? 'This fork needs' : 'These forks need'} its messages and ${forks.length === 1 ? 'goes' : 'go'} too:</p><ul>${forks.map(({name,closed}) => `<li>${esc(name)}${closed ? '' : ' (not deleted yet)'}</li>`).join('')}</ul>` : ''}
      ${opens ? '<p>Work in progress there stops.</p>' : ''}<p class="settings-error" role="alert"></p>
      <div class="actions"><button value="cancel">Cancel</button><button value="delete">${forks.length ? 'Delete with its forks' : 'Delete history'}</button></div>`,async () => {
      const buttons = [...dialog.querySelectorAll('button')],alert = dialog.querySelector('[role=alert]'),yes = buttons.at(-1),name = yes.textContent;
      const lock = isBusy => {
        for (const button of buttons) button.disabled = isBusy;
        yes.textContent = isBusy ? 'Deleting…' : name;
      };
      alert.textContent = '';
      lock(true);
      try {
        const isGone = await kept().erase(chat.id,forks);
        if (!isGone) return await askToErase(chat,at,true);
        dialog.close();
        withoutChat(at,'erase');
        paintClearing();
        toast('Deleted the history of '+chat.name);
      } catch (error) {
        lock(false);
        alert.textContent = 'The history was not deleted: '+error.message;
        yes.focus();
      }
    });
    dialog.querySelector('[value=cancel]').focus();
  }
  // A deletion that began cannot stop.
  dialog.oncancel = event => {
    if (dialog.querySelector('button:disabled')) event.preventDefault();
  };
  $('more').onclick = () => {
    const at = limit;
    limit += SHOWN;
    paintChats();
    $('chats').children[at].querySelector('button').focus();
  };
  $('chats').onclick = ({target}) => {
    const button = target.closest('button'),action = button?.dataset.do;
    if (!action) return;
    const {chat:id} = button.closest('li').dataset,all = kept().chats(),at = all.findIndex(chat => chat.id === id),chat = all[at];
    // Another window took it.
    if (!chat) return paint();
    if (action === 'open') return kept().open(id);
    if (action === 'restore') {
      const project = kept().restore(id);
      withoutChat(at,'restore');
      return toast(`Restored ${chat.name}${project ? ' to '+project : ''}`);
    }
    button.disabled = true;
    askToErase(chat,at).catch(error => toast(error.message)).finally(() => {button.disabled = false});
  };
  $('pick').onclick = () => Pop.open({anchor:$('pick'),width:240,onPick:row => row.run(),
    items:READS.map(({value,name}) => ({name,current:value === chosen(),run:() => choose(value)}))});
  return {id:'history',group:'Chat',name:'History',icon:'History',box,paint,known:() => !!source.settings() || !!kept()};
};
module.exports.css = `
#settings .settings-history :is(p,h3,li,.settings-row,small,.minibtn) {font:var(--font-body)}
#settings .settings-history h2 {font:var(--font-title)}
#settings .settings-history :is(h3,.who) {font-weight:var(--strong,600)}
#settings .settings-history [data-kept]:not([hidden]) {display:contents}
#settings .settings-history .kept {color:var(--muted)}
`;
