// A chat whose agent can change while it goes on. Each agent works in a chat of its own, see real/chat.js, and the page always
// sees the one that has the conversation now. The change happens with the next message of the user. Until the new agent takes
// this message, the former one is untouched, so after a failure the chat is as it was before.
const createRealChat = require('real/chat');
const createOwnTerminals = require('real/own-terminals');
const {isLoginError} = require('real/login-needed');

// The session that gets the helpers and the programs of a session that closes.
const GOES_ON_IN = 'app.circus/goesOnIn';
// What each agent has for itself. The machine and the folder are those of the chat.
const OWN = ['harness','model','level'];
const pickOwn = ({harness,model,level}) => ({harness,model,level});
// own: what this object has itself. All the rest comes from get(), which can give another object each time.
const forward = (get, own) => new Proxy(own,{get:(own, key) => key in own ? own[key] : get()[key]});

/**
 * The same as real/chat.js, and:
 * state: the choices of the chat, shared with the composer. state.next: {harness, model, level}, the agent that the user chose for
 * the next message, or nothing.
 * former: the stays of the agents before, see real/feed.js. leaving: {harness, session}, a former session that still has to close.
 * terminals: {get(), set(value)}, what the chat keeps about the terminals of the user, see real/own-terminals.
 * ui: also agentChanged(), and notMoved(name, error): the agent with this name did not start, and the message is in the field.
 */
module.exports = function createChat({state,former:stays = [],leaving,saved,fork,offered,unsent,children,terminals,clock,ui,...setup}) {
  // A fork changes the sessions of its stays, and the chat that it comes from can have the same objects.
  let former = stays.map(stay => ({...stay}));
  // The clock of another machine can go ahead, but nothing that it tells is in the future.
  const toClock = at => clock.now() - Math.max(0,Date.now() - at);
  const own = createOwnTerminals({links:setup.links,kept:terminals,place:() => state,toClock,changed:ui.terminals});
  const link = () => setup.links.on(state.machine);
  const nameOf = id => link().agents().find(agent => agent.id === id)?.name ?? id;
  const lineWatchers = new Set();
  const showLines = () => {for (const run of lineWatchers) run()};
  // now: the chat with the agent that has the conversation. next: one without a session, for the choice of the user.
  // trial: {old, former, values, entry, isTaken, stop}, from the message for a new agent until it works. old: the chat before.
  let now,next,trial,watchLogin,unwatchLogin;

  // values: the agent, its model and its level. more: what only this agent gets.
  function create(values, more) {
    const one = {values},isShown = () => one === now,isSeen = () => isShown() || one === next;
    one.state = new Proxy(state,{
      get:(all, key) => (OWN.includes(key) ? one.values : all)[key],
      set(all, key, value) {
        (OWN.includes(key) ? one.values : all)[key] = value;
        return true;
      }
    });
    const shownOnly = Object.fromEntries(['stored','kept','commands','moved','offered','place'].map(name => [name,(...given) => isShown() && ui[name]?.(...given)]));
    one.chat = createRealChat({...setup,own,toClock,state:one.state,...more,ui:{...ui,...shownOnly,
      changed() {
        if (isShown()) watchStart();
        if (isSeen()) ui.changed();
      },
      failed:text => isSeen() && ui.failed(text),
      unprepared:text => isSeen() && ui.unprepared(text,one.state.harness),
      connected:error => isShown() && !trial && ui.connected(error)
    }});
    one.chat.extensionLines.watch(() => isShown() && showLines());
    return one;
  }
  function show(one) {
    now.values = pickOwn(state);
    Object.assign(state,pickOwn(one.values));
    one.values = state;
    now = one;
    unwatchLogin?.();
    unwatchLogin = watchLogin?.();
    showLines();
    for (const name of ['stored','commands','terminals','offered','changed']) ui[name]?.();
  }
  function choose(values) {
    state.next = values;
    next = create(values);
    next.chat.prepare({...values});
  }
  function dropNext() {
    next?.chat.leave({});
    next = undefined;
    delete state.next;
  }
  const isNew = () => {
    const kept = now.chat.save();
    return !kept?.session && !kept?.fork;
  };

  async function send(text, choice = {}) {
    if (!next || trial && now !== trial.old || choice.told || choice.turn) return now.chat.send(text,choice);
    const {conversation} = now.chat,waiting = conversation.takeWaiting();
    const entry = {id:choice.id ?? crypto.randomUUID(),value:waiting ? `${waiting}\n\n${text}` : text,mode:'steer',at:Date.now()};
    const {harness} = next.state,isOwn = !trial;
    try {
      // No state: the button rests while an agent works, so this needs two messages at the same moment.
      if (trial || conversation.isBusy()) throw new Error(`${nameOf(state.harness)} still works`);
      await move(entry,choice);
    } catch (error) {
      if (isOwn && trial) goBack();
      const keeps = choice.returns === false,returned = keeps ? waiting : entry.value;
      if (returned) conversation.returned.unshift({...entry,value:returned});
      ui.changed();
      if (keeps) throw error;
      if (!error.isStop) ui.notMoved(nameOf(harness),error);
    }
  }
  async function move(entry, choice) {
    const old = now,{chat} = old,stop = Promise.withResolvers();
    stop.promise.catch(() => {});
    const own = trial = {old,former,entry,stop:() => stop.reject(Object.assign(new Error('You stopped the start'),{isStop:true}))};
    // A fork has no session before its first message.
    if (!chat.session()) await chat.open();
    const until = chat.hostTime(),values = own.values = pickOwn(next.state),stays = [...former,{...pickOwn(state),session:chat.session(),until}];
    const start = async session => {
      if (trial !== own) return;
      const one = create({...values},{saved:session,comesBack:!!session,former:stays,loaded:chat.conversation.conversations(),offered:{time:until}});
      own.one = one;
      // Our history shows what the agent said before. It starts with the message.
      if (session) await one.chat.restore({asleep:true,choice:values});
      else one.chat.prepare(values);
      if (trial !== own) return;
      // From here on a choice of the user is for the new session.
      dropNext();
      show(one);
      await one.chat.send(entry.value,{...choice,id:entry.id,isTry:true});
    };
    const session = stays.findLast(({harness}) => harness === values.harness)?.session;
    const begun = start(session).catch(error => {
      if (!error.isGone) throw error;
      own.one.chat.leave({});
      return start();
    });
    await Promise.race([begun,stop.promise]);
    former = stays;
    leaving = {harness:old.values.harness,session:chat.session()};
    trial.isTaken = true;
    ui.agentChanged();
    ui.kept();
    watchStart();
  }
  // An agent can take a message and tell only then that its login is missing.
  function watchStart() {
    if (!trial?.isTaken) return;
    const {conversation} = now.chat,turn = conversation.turns.at(-1);
    const works = !!turn && ['tools','thoughts','responses'].some(kind => turn[kind].length);
    if (turn?.fault === 'login' && !works) {
      const {entry,old} = trial,name = nameOf(state.harness),error = Object.assign(new Error(turn.reason),{isLogin:true});
      goBack();
      old.chat.conversation.returned.unshift(entry);
      ui.changed();
      return ui.notMoved(name,error);
    }
    if (works || !conversation.isBusy()) end();
  }
  // Nothing happened to the former agent, so it only comes back.
  function goBack() {
    const {old,one,isTaken} = trial,others = one?.chat.conversation.unsent().filter(({id}) => id !== trial.entry.id) ?? [];
    ({former} = trial);
    leaving = trial = undefined;
    if (now !== old) {
      const values = pickOwn(state);
      show(old);
      choose(values);
    }
    old.chat.conversation.returned.push(...others);
    // No state: only the console gets it.
    one?.chat.leave({closes:true}).catch(error => console.warn('The session of the new agent did not close:',error));
    if (isTaken) ui.agentChanged();
    ui.kept();
  }
  function end() {
    const {old} = trial;
    trial = undefined;
    now.chat.conversation.returned.push(...old.chat.takeQueue());
    old.chat.leave({});
    ui.kept();
    closeLeft();
  }
  // It has to come after the change of the row in the list. Otherwise the core would free the task of the chat.
  async function closeLeft() {
    const {harness,session} = leaving;
    try {
      await link().request(harness,'session/close',{sessionId:session,_meta:{[GOES_ON_IN]:now.chat.session()}});
    } catch (error) {
      // No state: only the console gets it.
      console.warn('The session of the former agent did not close:',error);
    }
    if (leaving?.session === session) leaving = undefined;
    ui.kept();
  }

  now = create(state,{saved,fork,former,offered,unsent,children});
  if (state.next) choose(state.next);
  const picked = () => (next ?? now).chat;

  return forward(() => now.chat,{
    send,
    /** The agent that has the chat, its model, its level and `next`, as the next page has to begin with them. */
    agent:() => trial && !trial.isTaken ? {...pickOwn(trial.old.values),next:trial.values} : {...pickOwn(state),next:state.next},
    save() {
      const isTrying = trial && !trial.isTaken,kept = (isTrying ? trial.old : now).chat.save();
      return kept && {...kept,former:former.length ? former : undefined,leaving,
        // The next page cannot know if the new agent would have started, so the user sends it again.
        ...(isTrying && {unsent:[...kept.unsent,{...trial.entry,goesBack:true}]})};
    },
    restore:async choice => {
      const restored = await now.chat.restore(choice);
      if (leaving) closeLeft();
      return restored;
    },
    /** The user chose this agent. Before the first message the chat is its own at once. */
    changeAgent(id, choice) {
      if (isNew()) return now.chat.changeAgent(id,choice);
      dropNext();
      if (id !== state.harness) choose({model:'',level:'',...pickOwn(former.findLast(({harness}) => harness === id) ?? {}),harness:id,...choice});
    },
    stop() {
      if (trial && !trial.isTaken) trial.stop();
      else now.chat.stop();
    },
    /** Goes to the agent that has the conversation now. */
    compact:choice => now.chat.send('/compact',choice),
    harnesses() {
      const all = now.chat.harnesses(),chosen = next?.chat.harnesses().find(({id}) => id === next.state.harness);
      return chosen ? all.map(agent => agent.id === chosen.id ? chosen : agent) : all;
    },
    levels:() => picked().levels(),
    commands:() => picked().commands(),
    takesAudio:() => picked().takesAudio(),
    choose:(name, value) => picked().choose(name,value),
    extensionLines:{list:() => now.chat.extensionLines.list(),watch(run) {lineWatchers.add(run)}},
    login:forward(() => now.chat.login,{
      watch(news) {
        watchLogin = () => now.chat.login.watch(news);
        unwatchLogin = watchLogin();
        return () => unwatchLogin();
      }
    })
  });
};
