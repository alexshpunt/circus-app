// The tasks in one chat: the tab of the side panel, the button in the head of the chat and the steps above the message field.
const createClient = require('tasks/client');
const createView = require('tasks/view');
const createStart = require('tasks/start');
const {planOf,wholeOf} = require('tasks/words');

/**
 * shared: an object that all chats of the window have in common. source(): where this chat has its tasks, {key, ask, watch,
 * addressOf}, see tasks/client.js. chat(): {name, agent, session, owner, around, isFar, isClown} of this window. owner: {name, agent,
 * session} of the chat that this one helps. around: the projects around
 * the chat as {id, name, isPrivate}, the nearest one first, with the IDs of Circus Core. The views get {project, projectName} of
 * the one with the tasks of the chat in its place. button: in the head of the chat. paintSteps(): draws the row above the message field again.
 * kept: {get(), set(number)}, the last task of the chat. isHidden(): the user does not see this chat.
 * locks, openChat and toast: see tasks/start.js. For the other needs see tasks/view.js.
 */
module.exports = function startTasks({shared,source,chat:chatOfWindow,button,paintSteps,kept,isHidden,locks,openChat,toast,...needs}) {
  const {clients,chats} = shared.tasks ??= {clients:new Map(),chats:new Set()};
  const listeners = new Set(),made = new Set();
  let client,leave,own = [],askedFor,isLate = false,plan = '',lastPlace = '';

  function chat() {
    const {around,...me} = chatOfWindow(),whole = wholeOf(around);
    return {...me,project:whole?.id,projectName:whole?.name};
  }
  // The user can choose another machine before the first message.
  function connect() {
    const {key,...place} = source();
    if (!clients.has(key)) {
      clients.set(key,createClient(place));
      made.add(key);
    }
    if (client === clients.get(key)) return;
    leave?.();
    client = clients.get(key);
    [own,askedFor] = [[],undefined];
    leave = client.subscribe(changed);
  }
  const tell = () => {for (const listener of listeners) listener()};
  /** The task of the chat. It keeps a finished one in view until it takes another one. */
  function mine() {
    const now = client.ofChat(chat());
    if (now) return now;
    const last = client.get(kept.get());
    return last && !client.isOpen(last) ? last : undefined;
  }
  /** The steps of the chat go into the task that it takes. Until the page has read this task, it shows them as they were. */
  const steps = () => client.full(client.ofChat(chat())?.number)?.todo ?? own;
  /** The task for the row above the message field: that of the chat, or else that of its owner. */
  function taskOfRow() {
    const me = chat(),task = client.ofChat(me);
    if (task) return {number:task.number,title:task.title,open:() => view.show()};
    const theirs = me.owner && client.ofChat(me.owner);
    return theirs && {number:theirs.number,title:theirs.title,owner:me.owner.name,open:() => view.openTask(theirs.number)};
  }
  function planOfRow() {
    const all = steps(),task = client.ofChat(chat());
    // The list has the count before the page has read the steps.
    const note = all.length || task?.steps[1] ? '' : 'No steps yet';
    return {...planOf(all),note,isOnlyHere:!taskOfRow()};
  }
  function changed() {
    // A chat behind another one reads its steps when it comes to the front.
    if (isHidden()) return void (isLate = true);
    isLate = false;
    const me = chat(),task = client.ofChat(me);
    if (task) {
      if (kept.get() !== task.number) kept.set(task.number);
      const read = () => {
        own = [];
        paint();
      };
      if (client.isFresh(task.number)) own = [];
      else client.load(task.number).then(read,() => {});
    } else {
      const asked = askedFor = client.ownSteps(me).then(found => {
        if (asked !== askedFor) return;
        own = found;
        paint();
      },() => {});
    }
    paint();
  }
  function paint() {
    const task = client.ofChat(chat()),name = task ? task.number + ' ' + task.title : '';
    button.hidden = !task;
    if (button.dataset.task !== name) {
      button.dataset.task = name;
      button.innerHTML = needs.icon('task') + '<span></span>';
      button.lastChild.textContent = name;
      button.title = 'Task of this chat: ' + name;
      button.setAttribute('aria-label',button.title);
    }
    const next = JSON.stringify([planOfRow(),taskOfRow()]);
    if (next !== plan) {
      plan = next;
      paintSteps();
    }
    tell();
  }
  connect();
  chats.add(connect);
  const start = createStart({client:() => client,machine:() => source().key,locks,openChat,toast});
  const view = createView({...needs,start,chat,client:() => client,mine,ownSteps:() => own,subscribe:listener => listeners.add(listener)});
  button.onclick = () => view.show();
  window.addEventListener('pagehide',() => {
    leave();
    chats.delete(connect);
    // The code of a closed chat stops, so another chat makes a new client.
    for (const key of made) {
      clients.get(key).stop();
      clients.delete(key);
    }
    if (made.size) for (const run of chats) run();
  });
  // The other parts of the page start after this one.
  setTimeout(changed);
  return {
    show:view.show,
    /** This chat gets the task. Fails when another one has it. */
    take:number => client.take(number,chat().session),
    /** The steps as a plan for the row above the message field, also without steps. The own plan of the agent shows only without them. */
    plan:planOfRow,
    /** {number, title, owner, open()} for this row. owner: the name of the chat that has the task, if this one helps it. */
    task:taskOfRow,
    /** The chat got its session, another machine, another project or another name. */
    moved() {
      connect();
      const place = JSON.stringify(chat());
      if (place === lastPlace) return;
      // The projects around the tasks can be other ones too.
      if (lastPlace) client.read();
      lastPlace = place;
      changed();
    },
    comeToFront() {
      if (isLate) changed();
    }
  };
};
