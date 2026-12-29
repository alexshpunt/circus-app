// Open Session in a new chat: the earlier sessions of the chosen agent in the chosen folder. The chosen one continues in
// this chat, and what the user already typed stays in the message field.
const {ageOf} = require('real/session-list');
const askFirst = require('open-session/question');

/**
 * place(): {machine, agent, folder, name}, the choices of the chat. name: that of the agent.
 * source: where the sessions come from:
 *   list(place): resolves with [{id, title, updatedAt, terminal}], the newest first. terminal: where a session is open.
 *   chatOf(session, place): the chat that already has the session. show(chat): goes there.
 *   open(session, place): {opened, leave()}. opened: resolves when the session can continue. leave(): nobody waits any more.
 * wait(shown, cancel): shows that the session opens. leaveNew(), backToNew(): the chat stops being a new one, and is one again.
 * begin(session): resolves when the chat shows the session.
 */
module.exports = function createOpenSession({Pop,item,button,place,source,wait,leaveNew,backToNew,begin,status,focusDraft}) {
  const lists = new Map();
  let opening;

  function listOf(where) {
    const key = JSON.stringify([where.machine,where.agent,where.folder]);
    if (!lists.has(key)) lists.set(key,{sessions:[]});
    return lists.get(key);
  }
  /** The last list stays until the answer. */
  async function load(where, changed) {
    const list = listOf(where),own = list.asked = Symbol('asked');
    list.error = undefined;
    const answer = await source.list(where).then(sessions => ({sessions}),error => ({error:error.message}));
    if (list.asked !== own) return;
    Object.assign(list,{asked:undefined},answer);
    changed();
  }

  function show() {
    const where = place(),list = listOf(where),anchor = button.offsetWidth ? button : document.getElementById('titlebar');
    const quiet = text => item(text,null,'',true);
    function noteOf(session) {
      const at = source.chatOf(session,where) ? 'In Circus' : session.terminal && 'Open in '+session.terminal;
      return [at,session.updatedAt && ageOf(session.updatedAt)].filter(Boolean).join(' · ');
    }
    function rows() {
      const found = list.sessions.map(session => item(session.title,() => pick(session,where,anchor),noteOf(session)));
      if (list.error) return [quiet(`${where.name}: ${list.error}`),item('Try again',show),...found];
      if (found.length) return found;
      return [quiet(list.asked ? `Asking ${where.name}…` : `${where.name} has no earlier sessions in ${where.folder}`)];
    }
    load(where,() => {
      // The answer comes when the user already closed the list or opened another one.
      if (!Pop.isOpen() || Pop.items !== shown) return;
      const chosen = Pop.visible()[Pop.sel]?.name;
      shown = Pop.items = rows();
      const same = Pop.visible().findIndex(({name,off}) => name === chosen && !off);
      Pop.sel = same < 0 ? Pop.nextIdx(-1,1) : same;
      Pop.render();
      Pop.position();
    });
    Pop.open({anchor,width:460,filter:true,placeholder:`Search sessions of ${where.name} in ${where.folder}…`,
      items:rows(),onClose:focusDraft,onPick:row => row.run()});
    let shown = Pop.items;
  }

  function pick(session, where, anchor) {
    const chat = source.chatOf(session,where);
    if (chat) return source.show(chat);
    const start = () => openHere(session,where);
    if (session.terminal) askFirst({session,anchor,yes:start,no:focusDraft});
    else start();
  }

  function openHere(session, where) {
    const own = opening = source.open(session,where);
    status('');
    leaveNew();
    wait(true,cancel);
    own.opened.then(async () => {
      if (opening !== own) return;
      opening = undefined;
      // From here on the chat has the session, so a failure is one of any chat.
      try { await begin(session,where); }
      finally {
        wait(false);
        focusDraft();
      }
    },error => {
      if (opening !== own) return;
      leave();
      status(`${where.name} did not open the session: ${error.message}`,[['Try again',() => openHere(session,where)]]);
    });
  }
  function leave() {
    opening = undefined;
    wait(false);
    backToNew();
  }
  function cancel() {
    opening.leave();
    leave();
  }
  document.addEventListener('keydown',event => {
    if (event.key !== 'Escape' || !opening || Pop.isOpen() || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    cancel();
  },true);
  button.onclick = show;
  return {show};
};
