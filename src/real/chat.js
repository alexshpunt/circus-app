// One chat with a real agent. The conversation follows the journal of its session, and this part sends what the user does:
// messages, answers, choices of a model, a stop and a restart. For a change of the agent, see real/agent-change.js.
const attachTo = require('real/screens');
const createConversation = require('real/conversation');
const createFeed = require('real/feed');
const createSubagents = require('real/subagents');
const createContext = require('real/context');
const createPrompts = require('real/prompts');
const createOfferedText = require('real/offered-text');
const createPayer = require('real/payer');
const createExtensionLines = require('real/extension-lines');
const {readOptions,optionId} = require('real/options');
const {fromHome} = require('links/names');
const learnOptions = require('real/learn-options');
const {isRead,logUnread} = require('real/messages');
const {groupCommands} = require('real/commands');
const createQueue = require('real/queue');
const {createLogin} = require('real/login');
const {nextChoice} = require('real/agent-options');
const {isLoginError} = require('real/login-needed');
const readAgentMessages = require('real/agent-message');
const {wrap} = require('speech/voice-text');
const {hasOnlyNotices} = require('real/notices');
const waitOf = require('real/wait');
const {findForkPlace,findRewindPlace} = require('real/fork-place');

const DELIVERY = 'app.circus/delivery';
// The message that comes after this one in the queue.
const BEFORE = 'app.circus/before';
// A stop leaves the messages that wait.
const KEEP_WAITING = 'app.circus/keepWaiting';
// The user did not write this message.
const FROM_CORE = 'app.circus/fromCore';
// The host has another version of what the agent works with.
const PROMPT_CHANGED = '_circus/prompt_changed';
// What extensions stored in the session, and the data for their halves in the agent.
const ENTRIES = '_app.circus/entries';
const SEND = '_app.circus/session/send';
// A conversation that went on without the chat comes in parts until it meets what the chat shows.
const MISSED_PARTS = 10;
// A text can come faster than the chat can draw it.
const DRAW_MS = 50;
// The agent has the message of the user already, so Try again only asks for the rest of the work.
const GO_ON = 'The model failed, so your work stopped before its end. Continue it from where it stopped.';
// The login came after the agent took the message. The rest is as after a failure of the model.
const AFTER_LOGIN = 'Your login was missing, so your work stopped before its end. The user logged in now. Continue the work from where it stopped, and answer the last message of the user.';
const ATTACHMENTS = /!\[[^\]]*\]\(attachment:[^)]+\)\s*/g;

// A chat without a page that draws them.
const noTranscripts = () => require('speech/transcripts')({source:null,assets:new Map(),keep:async () => {},changed() {}});
// Circus Core adds what a clown knows about itself to its session.
const clownOf = ({clown}) => clown && {'app.circus/clown':clown};
// It also gives an agent what the agents before it talked about, or what it missed since it left.
const pastOf = former => former.length && {'app.circus/follows':former.map(({harness,session,until}) => ({agent:harness,session,until}))};
// The list has a new chat only after its first message, so Circus Core does not know its project before.
const inProject = id => id && {'app.circus/project':id};
const metaOf = (...parts) => parts.some(Boolean) && {_meta:Object.assign({},...parts)};
const placeOf = ({machine,harness,folder}) => [machine,harness,folder].join('\n');

/**
 * links: the connections of the page to the agent hosts.
 * saved, unsent: what save() returned in the page before this one: the session, and the messages that no host had.
 * offered: what the page before this one kept about the texts of extensions for the message field, see real/offered-text.
 * fork: the place in the session of another chat where this chat goes on, see forkPlace(). The first message makes the session.
 * former: the sessions of the agents that this chat had before, the oldest first, and loaded: what is here of them, see real/feed.js.
 * comesBack: the saved session is one of them, and its agent has to hear what came after it.
 * children: the subagents of the agent that save() returned, see subagents.js.
 * state: the choices of the chat, shared with the composer.
 * project: gives the row of the project around the chat in Circus Core, or nothing.
 * own: the terminals of the user, see real/own-terminals.
 * pictures: turns the pictures of a message into content for the agent, and back.
 * transcripts: those of the voice messages, see speech/transcripts.js.
 * limits: those of the agent, see limits/source. Nothing in a test without them.
 * ui: {changed(), terminals(), stored(), kept(), failed(text), unprepared(text), connected(error), moved(), place(text), offered()}. place and offered: see real/offered-text. terminals: those in the background or those of the user changed. stored: extensions stored more in the session. kept: what save() returns changed. An error of connected says why the agent of the session did not come back. moved: the agent works in another folder now, and state has it.
 */
module.exports = function createRealChat({links,saved,fork,former = [],loaded,comesBack,offered,unsent = [],children,state,project = () => {},own,toClock,pictures,transcripts = noTranscripts(),limits,ui}) {
  const reading = {folder:state.folder,toClock,showPicture:pictures.show,showFile:pictures.showFile,
    placeWords:transcripts.place,recordingKept:transcripts.heard};
  const conversation = createConversation(reading);
  const feed = createFeed({own:conversation,agent:() => state.harness,session:() => shownSession(),former,options:reading,loaded,
    loadPart:({harness,session}, before) => loadPartOf(harness,session,before)});
  const subagents = createSubagents({saved:children,conversation,options:reading,changed:() => changed(),kept:ui.kept,link:{
    follow:(id, take) => link().follow(state.harness,id,take),page:(id, before) => link().page(state.harness,id,before),
    history:id => link().history(state.harness,id)
  }});
  // The messages between the agent and its subagents are in no turn.
  const isBetween = ({message}) => ['session_message','session_message_chunk'].includes(message?.params?.update?.sessionUpdate);
  const context = createContext({usage:() => conversation.usage,changed:ui.changed,
    read:async () => shownSession() && await links.on(state.machine).context(state.harness,shownSession())});
  const prompts = createPrompts({changed:() => changed(),read:async () => link().prompts(state.harness,session),
    changesOf:async since => link().promptChanges(state.harness,session,since)});
  // A new chat has no past that it could miss.
  const offeredText = createOfferedText({saved:offered ?? (saved ? {} : {time:''}),place:text => ui.place(text),changed:() => ui.offered()});
  const payer = createPayer({changed:ui.changed,ask:() => link().request(state.harness,'auth/status',{})});
  // The model and the level that the next session gets, and the choices that the chat started with.
  const wanted = {};
  let usual = {};
  let session = saved,place = (saved || fork) && placeOf(state),opening,connecting,closing,unfollow,drawing,loading,meeting,arrived,watched,unwatch,isLeft = false,behind = 0;
  // The last message that waits to go to the agent. The next one goes after it.
  let lastPost = Promise.resolve(),lastLearn;

  const lineWatchers = new Set();
  const extensionLines = createExtensionLines(() => {for (const run of lineWatchers) run()});

  // The entries of extensions by their ID, in the order of the session.
  const stored = new Map();
  const timedEntries = type => [...stored.values()].filter(({customType}) => customType === type).map(({id,timestamp,data}) => ({id,time:Date.parse(timestamp),data}));
  function keepEntries(entries) {
    if (!entries?.length) return;
    for (const entry of entries) stored.set(entry.id,entry);
    ui.stored();
  }
  function keepLine({message}) {
    if (message?.method === ENTRIES) keepEntries(message.params.entries);
    else if (message?.params?.update?.sessionUpdate === 'session_rewound') return readEntries();
  }
  // The host deleted what extensions stored after the place where the session went back.
  async function readEntries() {
    const page = await loadPart().catch(() => {});
    if (!page) return;
    stored.clear();
    for (const entry of page.entries ?? []) stored.set(entry.id,entry);
    ui.stored();
  }

  // Nothing changes in the chat, so it is not drawn again. Several of these can come in a second, such as the state of an extension.
  const isUnread = ({direction,message}) => direction === 'from_agent' && !!message?.method && !isRead(message.method);

  const link = () => links.on(state.machine);
  const facts = () => link().agents().find(({id}) => id === state.harness);
  const options = () => conversation.options.length ? conversation.options : facts()?.options ?? [];
  const commands = () => conversation.commands.length ? conversation.commands : facts()?.commands ?? [];
  // Until the session of a fork is there, the chat shows the one of its source.
  const shownSession = () => session ?? fork?.session;
  const ask = (method, params) => link().request(state.harness,method,{sessionId:session,...params});

  function changed() {
    if (isLeft) return;
    feed.sync();
    drawing ??= setTimeout(() => {
      drawing = undefined;
      conversation.readWritten();
      subagents.settle();
      markQuiet();
      showOptions();
      conversation.redrawn.push(...prompts.place(conversation.turns,!!conversation.before));
      feed.sync();
      ui.changed();
      showTerminals();
      showCommands();
    },DRAW_MS);
  }
  // The agent is silent while it waits for its subagents.
  const waitsForOthers = () => subagents.working() > 0 && !conversation.turns.at(-1)?.tools.some(({live}) => live);
  const markQuiet = () => conversation.markQuiet(Date.now() - behind,!!connecting || waitsForOthers(),limits?.resetOf,waitsForOthers());
  let shownTerminals = '[]';
  function showTerminals() {
    // Their times are on a clock that runs on, so they are not compared.
    const now = JSON.stringify(conversation.terminals(),(key,value) => key === 'began' || key === 'end' ? undefined : value);
    if (now === shownTerminals) return;
    shownTerminals = now;
    ui.terminals();
  }
  let shownCommands = '[]';
  function showCommands() {
    const now = JSON.stringify(conversation.commandsNow());
    if (now === shownCommands) return;
    shownCommands = now;
    ui.commands();
  }
  function choices() {
    const known = readOptions(options()),{models} = known;
    const offered = !models.length || models.some(({key}) => key === wanted.model);
    const model = (offered ? wanted.model : undefined) ?? known.model ?? '';
    // The agent tells only the levels of its current model.
    const isOther = model !== known.model,usualLevels = isOther && model === usual.model && usual.levels;
    const levels = usualLevels || known.levels;
    // Nobody told the levels of another model yet, so the wanted one stays until the session tells them.
    const takesAny = isOther && !usualLevels;
    const level = [wanted.level,known.level].find(value => levels.includes(value) || takesAny && value) ?? '';
    return {models,model,levels,level};
  }
  function showOptions() {
    const {model,level} = choices();
    Object.assign(state,{model,level});
  }
  // The agent can move to another folder, such as with Teleport, and keep its session.
  function followFolder() {
    const {folder:told} = conversation;
    if (!told || place !== placeOf(state)) return;
    const folder = fromHome(told,link().home());
    if (folder === state.folder) return;
    state.folder = folder;
    place = placeOf(state);
    ui.moved();
  }
  function follow() {
    if (isLeft) return;
    watchHost();
    unfollow?.();
    unfollow = link().follow(state.harness,session,line => {
      if (extensionLines.take(line)) return;
      keepLine(line);
      if (line.message?.method === ENTRIES) return;
      if (offeredText.isText(line)) return offeredText.take(line);
      if (line.message?.method === PROMPT_CHANGED) return void prompts.load();
      if (isUnread(line)) return logUnread(line.message.method);
      const {lost} = conversation;
      // The clock of another machine can be wrong by minutes.
      behind = Date.now() - Date.parse(line.time);
      if (!isBetween(line)) conversation.take(line);
      subagents.take(line);
      answerOwed();
      followFolder();
      if (conversation.lost && !lost) resume();
      meet();
      endWait();
      changed();
    });
    prompts.load();
  }

  function answerOwed() {
    for (const {id,result} of conversation.takeOwed()) link().answer(state.harness,id,result);
  }
  // ACP has another way to stop each kind of work in the background.
  function stopInBackground(id) {
    const kind = conversation.terminals().find(own => own.id === id)?.kind;
    if (kind === 'subagent') return link().notify(state.harness,'session/cancel',{sessionId:id});
    return kind === 'call' ? ask('tool_call/cancel',{toolCallId:id}) : ask('terminal/cancel',{terminalId:id});
  }

  function endWait() {
    if (!conversation.isReplaying()) arrived?.resolve();
  }

  // One try to connect. A later one takes its place.
  function connect(run) {
    const own = run().catch(error => {
      if (opening === own) opening = undefined;
      throw error;
    }).finally(() => {
      if (connecting !== own) return;
      connecting = undefined;
      changed();
    });
    opening = connecting = own;
    const tell = error => {
      // The card in the chat says it.
      if (isLoginError(error) && conversation.turns.length) {
        conversation.needLogin(error.message);
        changed();
        error = undefined;
      }
      if (session && (opening === own || error && !opening)) ui.connected(error);
    };
    own.then(() => tell(),tell);
    if (conversation.turns.length) changed();
    return own;
  }
  // The session of the chosen agent and folder. After an exit of the agent the same session continues.
  function open() {
    if (conversation.exited && !connecting || place && place !== placeOf(state)) opening = undefined;
    return opening ?? connect(start);
  }
  // A restart of the host or a new choice can begin another try meanwhile.
  async function connected() {
    for (;;) {
      const own = open();
      const error = await own.then(() => undefined,error => error);
      if (opening && opening !== own || error?.isRestart) continue;
      if (error) throw Object.assign(error,{isUnconnected:true});
      if (!conversation.exited) return;
    }
  }
  const makeSession = (harness, setup) => link().request(harness,'session/new',{...setup,...metaOf(clownOf(state),inProject(project()),pastOf(former))});
  async function start() {
    const target = placeOf(state),isKnown = (session || fork) && place === target;
    place = target;
    // A process that still stops would lose the message.
    await closing?.catch(() => {});
    const {harness,folder} = state,setup = {cwd:folder,mcpServers:[]};
    if (isKnown) {
      if (fork) await makeFork(setup);
      // Without the start of the conversation the agent tells all of it.
      await ask('session/resume',{...setup,...(!conversation.whole && {replayFrom:{type:'start'}}),...metaOf(comesBack && pastOf(former))}).catch(error => {
        throw comesBack && !isLoginError(error) ? Object.assign(error,{isGone:true}) : error;
      });
      comesBack = false;
      await meet();
    } else {
      // The session starts with what the user sees, also when the agent has another default by now or does not offer the
      // choice of the last launch any more. Before the agent told its options the chat shows nothing, and the choice stays.
      wanted.model = state.model || wanted.model;
      wanted.level = state.level || wanted.level;
      const result = await makeSession(harness,setup);
      // Meanwhile the user chose another agent or folder.
      if (target !== placeOf(state)) return open();
      await enter(result.sessionId);
      return;
    }
    conversation.exited = false;
    await setOptions();
  }
  // The chat goes on in a session that has nothing yet.
  async function enter(id) {
    session = id;
    prompts.forget();
    extensionLines.clear();
    stored.clear();
    ui.stored();
    follow();
    conversation.exited = false;
    await setOptions();
    await setOwnOptions();
  }
  // What the user chose on the page of the agent. Only a new session gets it, so an open chat keeps its values.
  async function setOwnOptions() {
    const chosen = link().settings?.()?.agent_options?.[state.harness],done = new Set();
    for (let next; (next = nextChoice(chosen,conversation.options,done)); done.add(next.configId)) {
      // The chat works also without it.
      const result = await ask('session/set_config_option',next).catch(error => console.warn('The agent did not take an option:',error));
      if (result) conversation.options = result.configOptions;
    }
  }
  // Nothing stands before the first message, so a new session is the same place. The old one stays complete until then.
  // Returns the last message of the old one, also when the user wrote it meanwhile.
  async function beginAgain() {
    for (const {id,isKept} of conversation.queue) if (isKept) cancelPrompt(id);
    const {harness,folder,model,level} = state,old = session;
    const {sessionId} = await makeSession(harness,{cwd:folder,mcpServers:[]});
    link().request(harness,'session/close',{sessionId:old}).catch(() => {});
    Object.assign(wanted,{model,level});
    const text = conversation.turns.at(-1)?.user;
    conversation.beginAgain();
    subagents.forget();
    // The old conversation is gone from here on. After a failure the message goes back to the composer.
    connect(() => enter(sessionId)).catch(() => {});
    return text;
  }
  // The agent copies the session of the source up to the place. It works on there meanwhile.
  async function makeFork(setup) {
    const params = {...setup,sessionId:fork.session,cursorId:fork.cursor};
    const result = await link().request(state.harness,'session/fork',params);
    const source = fork.session;
    session = result.sessionId;
    fork = undefined;
    feed.becomeCopy(source);
    conversation.becomeCopy();
    prompts.forget();
    follow();
  }
  // An agent tells its options with a session. The host knows them from the sessions before.
  async function learn() {
    const own = lastLearn = Symbol('learn');
    await link().learned;
    // The user chose another agent meanwhile.
    if (own !== lastLearn) return;
    // The composer has to show what the session starts with.
    changed();
    if (!options().length && !opening) await learnOptions(link(),state.harness,state.folder,changed);
  }
  // The levels depend on the model, so the model goes first.
  async function setOptions() {
    for (const [category,name] of [['model','model'],['thought_level','level']]) {
      const current = readOptions(conversation.options),offered = name === 'model' ? current.models.map(({key}) => key) : current.levels;
      const value = wanted[name];
      if (value && value !== current[name] && offered.includes(value)) await setOption(category,value);
    }
    wanted.model = wanted.level = undefined;
  }
  async function setOption(category, value) {
    const configId = optionId(conversation.options,category);
    const {configOptions} = await ask('session/set_config_option',{configId,type:'id',value});
    conversation.options = configOptions;
  }

  // The agent worked on without the host, or the host lost it, so it tells the whole conversation.
  function resume() {
    if (!session || conversation.exited && !connecting) return;
    const broken = opening;
    conversation.whole = false;
    arrived?.resolve();
    connect(async () => {
      // The try that the restart broke off. It can also find a chat that stays asleep.
      const isAsleep = await broken?.then(() => conversation.exited,() => false);
      if (!isAsleep) await start();
    }).catch(() => {});
  }
  // A chat that starts can still move to another machine.
  function watchHost() {
    if (watched === link()) return;
    unwatch?.();
    watched = link();
    unwatch = watched.onRestart(() => {
      conversation.doubt();
      resume();
    });
  }
  watchHost();

  // Loads what lies between the end that the agent told and what the chat shows.
  function meet() {
    if (!conversation.gap) return meeting;
    return meeting ??= loadMissed().finally(() => {meeting = undefined;});
  }
  async function loadMissed() {
    // If a part does not come, the chat shows the end, and the rest loads when the user scrolls up.
    for (let count = 0; conversation.gap && count < MISSED_PARTS; count++) {
      const before = conversation.gap,page = await loadPart(before).catch(() => {});
      if (!page) break;
      conversation.addOlder(page,before);
    }
    if (conversation.gap) conversation.show();
    endWait();
    changed();
  }

  // It comes without the agent, so the next host has it at once.
  const loadPart = before => loadPartOf(state.harness,shownSession(),before);
  const loadPartOf = (harness, session, before) => link().page(harness,session,before).catch(error => {
    if (!error.isRestart) throw error;
    return loadPartOf(harness,session,before);
  });
  async function loadFormer() {
    transcripts.take((await feed.loadFormer()).transcripts);
  }
  async function loadOlder() {
    if (!feed.before) return false;
    const {before} = feed;
    loading ??= (typeof before === 'string' ? loadPart(before).then(part => conversation.addOlder(part,before)) : loadFormer()).then(() => {
      changed();
      return true;
    }).catch(error => {
      ui.failed(error.message);
      return false;
    }).finally(() => {loading = undefined});
    return loading;
  }
  /** The part of the history before this place, by default before what the chat shows, for who only reads: {turns, before}. */
  async function readOlder(before = feed.before) {
    return before ? feed.read(before,loadPart) : {turns:[]};
  }
  // What is not loaded of all sessions of the chat.
  const unread = () => [...(conversation.before && shownSession() ? [{agent:state.harness,session:shownSession(),before:conversation.before}] : []),...feed.unread()];
  // The places of a text in the part that is not loaded. `where`: {messages, steps}.
  async function countOlder(text, where) {
    const sessions = unread();
    if (!sessions.length) return 0;
    const found = await link().search({field:'chat '+sessions[0].session,words:[text],...where,limit:1,sessions});
    return found.reduce((count, {places = 0}) => count + places,0);
  }

  /** How many failed steps are in the part that is not loaded. An older host cannot tell it. */
  async function countFailed() {
    const sessions = unread();
    if (!sessions.length) return 0;
    const found = await link().search({field:'failed '+sessions[0].session,words:[],messages:false,steps:true,failed:true,limit:1,sessions});
    return found.reduce((sum, {count = 0}) => sum + count,0);
  }

  const takesAudio = () => conversation.audio ?? !!facts()?.audio;
  const canQueue = () => !!facts()?.delivers;
  const cancelPrompt = id => {if (session) link().notify(state.harness,'$/cancel_request',{requestId:id})};
  const queue = createQueue({conversation,facts,cancel:cancelPrompt,send,changed,failed:message => ui.failed(message),
    toContent:text => pictures.toContent(text,() => {}),
    async ask(method, params) {
      await connected();
      return ask(method,params);
    }});
  // returns: a message that did not arrive goes back to the composer. Otherwise send() fails.
  // before: the ID of the waiting message that comes after it.
  // isTry: after any failure the chat goes back to the agent before, so send() only fails.
  // told: the user did not write the text, see real/reader. Then a message that did not arrive is gone, and send() fails.
  // sent(): runs when the agent has the message, long before its answer.
  async function send(text, {id = crypto.randomUUID(),later = false,turn,returns = true,isTry,told,sent,before} = {}) {
    // The message before it still waits for the login. The agent gets both as one.
    const waiting = !told && !turn && conversation.takeWaiting();
    if (waiting) text = `${waiting}\n\n${text}`;
    const waits = conversation.isBusy() && !turn;
    // Codex and Claude Code take each message into the current work. Only the others let the user choose.
    const mode = waits && canQueue() && later ? 'follow-up' : 'steer';
    conversation.prompt(id,text,{mode,turn,told,talk:told ? undefined : ui.talkOf?.(text)});
    const starts = conversation.exited || !opening,current = conversation.turns.at(-1);
    if (starts && current) current.starting = true;
    changed();
    try {
      const {answer} = await queuePost(id,text,mode,{told,before});
      delete current?.starting;
      changed();
      sent?.();
      await answer;
      queue.arrived(id);
    } catch (error) {
      delete current?.starting;
      if (isTry) throw error;
      // The user took the message out of the queue. Whoever sent it hears that only when it cannot come back.
      const outcome = await queue.outcomeOf(id);
      if (outcome?.isGone && !returns) throw Object.assign(new Error('The message was taken back'),{isWithdrawn:true});
      if (outcome || conversation.entryOf(id)?.isWithdrawn) return;
      if (told) {
        conversation.reject(id,error);
        changed();
        throw error;
      }
      if (isLoginError(error) && returns && !conversation.isQueued(id)) {
        conversation.reject(id,error);
        return changed();
      }
      // Nobody has the message, so it goes back to the composer. A chat with nothing else keeps it and shows why.
      const hasOthers = conversation.turns.filter(turn => !hasOnlyNotices(turn)).length > 1 || conversation.isQueued(id);
      const goesBack = shownSession() && conversation.isLocal(id) && (hasOthers || !returns);
      if (goesBack) conversation.giveBack(id);
      else conversation.reject(id,error);
      // The agent refused a command, which no turn of the chat shows.
      if (!returns && !goesBack && text.startsWith('/')) {
        changed();
        throw error;
      }
      // The line below the chat tells why an agent did not come. A chat without a session has no agent that could come.
      if (goesBack && !returns) {
        conversation.returned.pop();
        changed();
        throw error;
      }
      if (goesBack && fork) ui.failed(`The chat did not fork: ${error.message}`);
      else if (goesBack && !error.isUnconnected || text.startsWith('/')) ui.failed(error.message);
      changed();
    }
  }
  // Takes the session back to before the message of this turn and sends another one. Resolves when the session went back.
  // Until then nothing changes, so the user can try again after a failure.
  async function edit(turn, text) {
    const {cursor,problem} = editPlace(turn);
    if (problem) throw new Error(problem);
    if (cursor) {
      const isAfterOther = !!feed.newAgentAt(turn);
      await connected();
      await ask('session/rewind',{cursorId:cursor});
      // This message had brought the agent what the others said before it.
      if (isAfterOther) await ask('session/resume',{cwd:state.folder,mcpServers:[],...metaOf(pastOf(former))});
    } else await beginAgain();
    send(text);
  }
  /**
   * The place before the message of a turn as {cursor}, or {problem}: why the chat cannot go back there. Without both it
   * is the start of the session, and no agent needs to mark that.
   */
  function editPlace(turn) {
    if (feed.formerOf(turn)) return {problem:'Another agent went on after this message, so the chat cannot go back to it'};
    if (!session) return {problem:'Edit is possible after the first message of this chat'};
    if (!turn.messageId) return {problem:'Edit is possible when the agent has the message'};
    const cursor = findRewindPlace(conversation,turn);
    if (cursor) return {cursor};
    const isFirst = conversation.turns.find(turn => !hasOnlyNotices(turn)) === turn && !conversation.before;
    return isFirst ? {} : {problem:'The agent cannot go back to this message'};
  }
  // A reload of the page breaks off a message that waits for its agent. The next page sends it.
  async function sendUnsent() {
    if (!unsent.length) return;
    // Nobody could get a message of a fork without a session.
    const {lines,since} = session ? await link().history(state.harness,session) : {lines:[],since:new Date(0)};
    const arrived = new Set(lines.map(({direction,message}) => direction === 'to_agent' && message?.id));
    const left = unsent.filter(({id}) => !arrived.has(id));
    unsent = [];
    for (const {id,value,mode,at,goesBack} of left) {
      // The files went with the page before. A journal that begins later cannot tell whether the agent has the message.
      const text = value.replace(ATTACHMENTS,'').trim(),isKnown = Date.parse(since) <= at;
      if (isKnown && text === value.trim() && !goesBack) send(value,{id,later:mode === 'follow-up'});
      else if (text) conversation.returned.push({id,value:text,mode,at});
    }
    changed();
  }
  // The messages go to the agent in their order, also the ones that a restart of the host sends again.
  function queuePost(id, text, mode, choice) {
    const posted = post(id,text,mode,lastPost,choice);
    lastPost = posted;
    posted.catch(() => {
      if (lastPost === posted) lastPost = Promise.resolve();
    });
    return posted;
  }
  // Each message waits for the one before it and for the agent. It does not wait for the answer to the one before.
  async function post(id, text, mode, last, choice) {
    const {told,before} = choice;
    const turn = conversation.startedBy(id);
    const content = pictures.toContent(text,({name,share}) => {
      if (!turn) return;
      turn.sending = `Sending ${name}` + (share ? ` · ${Math.floor(share * 100)}%` : '');
      changed();
    }).finally(() => {delete turn?.sending});
    content.catch(() => {});
    // Without the agent all of them go back at once.
    await last.catch(error => {
      if (error.isUnconnected) throw error;
    });
    const prompt = await content;
    await connected();
    // The user stopped before the agent was there, or another agent has the chat.
    if (isLeft || !conversation.isLocal(id)) return {};
    // After a restart of the host the same message goes again.
    if (!told) wrap(prompt,choice.lines ??= ui.linesAround?.(text) ?? {});
    if (!prompt.some(({type}) => type === 'audio')) await transcripts.tell(id,text);
    const isChoice = (told || conversation.isQueued(id)) && canQueue();
    const _meta = (isChoice || told) && {...(isChoice && {[DELIVERY]:mode !== 'follow-up' ? 'steer' : facts().keeps ? 'queue' : 'follow_up',...(before && {[BEFORE]:before})}),...(told && {[FROM_CORE]:true})};
    const params = {sessionId:session,prompt,...(_meta && {_meta})};
    const answer = link().request(state.harness,'session/prompt',params,id).catch(error => {
      // The host ended before it wrote the message down. Otherwise the agent has it.
      if (!error.isRestart) throw error;
      return conversation.isLocal(id) && queuePost(id,text,mode,choice).then(({answer}) => answer);
    });
    answer.catch(() => {});
    ui.posted?.(text);
    return {answer};
  }

  // The history of the source up to the place. No agent has to run for it.
  async function showSource() {
    wanted.model = state.model;
    wanted.level = state.level;
    // Only the end of the whole conversation comes with its transcripts and the data of extensions.
    const [page,end] = await Promise.all([loadPart(fork.before),loadPart()]);
    if (!page.updates.length) throw new Error('The conversation of the source is not on this machine any more');
    transcripts.take(end.transcripts);
    conversation.takePage(page);
    keepEntries(end.entries);
    conversation.exited = true;
    showOptions();
  }

  // The new agent has no session before the next message. No agent has to run to show what stands above.
  async function showFormer() {
    wanted.model = state.model;
    wanted.level = state.level;
    showOptions();
    learn().catch(error => ui.unprepared(error.message));
    await loadOlder();
  }

  // Another agent has the chat from here on. closes: nobody needs this session.
  async function leave({closes}) {
    isLeft = true;
    clearTimeout(drawing);
    unfollow?.();
    unwatch?.();
    subagents.forget();
    // A session that still starts closes as soon as it is there.
    await opening?.catch(() => {});
    if (closes && session && !conversation.exited) await ask('session/close');
  }

  // The user did not write it, so it stands in the chat as a message of another agent does.
  function tell(from, text) {
    const message = `<circus from="${from}">${text}</circus>`;
    return send(message,{told:readAgentMessages(message)});
  }
  // After a failure of the model. Until the agent has the request, the failed turn works. After that a new turn does.
  async function goOn(request = GO_ON) {
    const turn = conversation.turns.at(-1);
    if (turn.retries) return;
    turn.retries = true;
    try {await tell('Circus',request)}
    // The line below the chat tells why an agent did not come.
    catch (error) {if (!error.isUnconnected) ui.failed(error.message)}
    finally {
      delete turn.retries;
      changed();
    }
  }

  const login = createLogin({conversation,link,changed,agent:facts,machine:() => links.machineOf(state.machine),hasSession:() => !!shownSession(),openProviders:id => ui.openAgent(id),
    async goOn(after, turn, needsStart) {
      // Pi reads the account only at its start.
      if (needsStart && session) {
        const isFirst = after === 'send' && !conversation.before && conversation.turns.filter(turn => !hasOnlyNotices(turn)).length === 1;
        if (isFirst) {
          // Pi keeps a session only after its first answer, so nobody can open this one again.
          return send(await beginAgain());
        }
        await ask('session/close');
        conversation.exited = true;
      }
      // The user can write meanwhile.
      if (conversation.turns.at(-1) !== turn) return;
      if (after === 'go-on') return goOn(AFTER_LOGIN);
      if (after === 'send') return send(conversation.takeWaiting());
      for (const key of ['fault','reason','login']) delete turn[key];
      changed();
      open().catch(() => {});
    }});

  return {
    conversation:feed,open,send,edit,editPlace,login,leave,
    /** Takes back what still waits for this agent, for the message field. */
    takeQueue() {
      const waiting = [...conversation.queue];
      for (const {id,isKept} of waiting) if (isKept) cancelPrompt(id);
      return waiting;
    },
    session:() => session,
    /** The end of the current second on the host. The core writes a fraction in another way, and then the lists would differ. */
    hostTime:() => new Date(Math.ceil((Date.now() - behind) / 1000) * 1000).toISOString().replace('.000',''),
    goOn:() => goOn(),
    /**
     * The place behind an answer for the `fork` of a new chat, or {problem}: why it cannot go on there, see real/fork-place.
     * chat: the agent and the former sessions of the new chat, when this one had several agents.
     */
    forkPlace(turn, answer, isEnd) {
      if (isEnd && (turn.working || turn.waits)) return {problem:'Fork is possible when the answer is complete'};
      const old = feed.formerOf(turn);
      const place = (old || shownSession()) && findForkPlace(old?.conversation ?? conversation,turn,answer,isEnd);
      const {harness,model,level} = old ?? state;
      if (place) return {session:old?.session ?? shownSession(),...place,...(former.length && {chat:{harness,model,level,former:old?.before ?? former}})};
      return {problem:isEnd ? 'The agent gave no place for a fork here' : 'Fork is possible only at the end of the work'};
    },
    /** Tells the agent something that the user did not write. */
    tell,
    loadOlder,readOlder,countOlder,countFailed,readPicture:pictures.read,
    /** What the agent told about its own subagents, see subagents.js. */
    subagents,
    /** What the agent runs in the background, see real/background, and the terminals of the user. */
    terminals:{
      list:() => conversation.terminals().concat(own.list()).sort((a, b) => b.isRunning - a.isRunning),
      /** Resolves with the text. */
      output:async id => own.has(id) ? own.output(id) : conversation.outputOf(id) ?? await link().output(id),
      attach:(id, screen) => own.has(id) ? own.attach(id,screen) : conversation.attachTo(id,screen) ?? attachTo(link(),id,screen,() => conversation.terminals().some(one => one.id === id && one.isRunning)),
      start:own.start,
      look:own.look,
      stop:id => own.has(id) ? own.stop(id) : stopInBackground(id)
    },
    /** What the agent waits for after it stopped, in words. */
    waitsFor:() => conversation.isBusy() ? undefined : waitOf({turn:conversation.turns.at(-1),entries:timedEntries('work'),programs:conversation.terminals()}),
    /** Returns the data that extensions stored in the session under this type. */
    entries:type => [...stored.values()].filter(({customType}) => customType === type).map(({data}) => data),
    commandsNow:() => conversation.commandsNow(),
    entriesOf:timedEntries,
    /** Stores data of an extension in the history. It comes back as a line. extra: {context, note}, see Circus Core. */
    async addEntry(type, data, extra) {
      if (!session) throw new Error('The chat has not started yet');
      await link().addEntry(state.harness,session,type,data,extra);
    },
    /** Gives data to the half of an extension in the agent. An agent that sleeps or exited starts for it. */
    async sendData(name, type, data) {
      await connected();
      await ask(SEND,{name,type,data});
    },
    /** Silence brings no line, so the page asks again and again. */
    lookAtSilence() { if (markQuiet()) ui.changed(); },
    // An agent that slept or exited starts, and its message says so.
    connecting:() => !!session && !!connecting && !conversation.exited,
    canQueue,takesAudio,queue,
    /** Makes the text of a recording for an agent that does not hear. */
    prepareRecording:reference => transcripts.prepare(reference),
    keepTranscript:transcript => link().keepTranscript(state.harness,session,transcript),
    /** The text of an extension that waits next to what the user wrote: {waiting(), drop()}. */
    offered:offeredText,
    usage:() => conversation.usage,
    /** The tokens and the cost of the whole chat, see real/spending. isShown: the user looks at them. */
    spent:isShown => state.harness === 'claude' ? payer(conversation.spent,isShown) : conversation.spent,
    /** What extensions show as long as they want, see real/extension-lines. watch(run): run() after each change. */
    extensionLines:{list:extensionLines.list,watch(run) {lineWatchers.add(run)}},
    /** What fills the context, see real/context. */
    context:context.now,
    save:() => shownSession() || former.length
      ? {session,children:subagents.save(),fork,offered:offeredText.save(),unsent:[...unsent,...conversation.unsent().map(({id,value,mode,at}) => ({id,value,mode,at}))]} : undefined,
    /** A message with files is on its way. The files exist only in this page. */
    isSendingFiles:() => conversation.unsent().some(({value}) => value.match(ATTACHMENTS)),
    harnesses() {
      const agents = link().agents(),isGone = session && !facts();
      // The user removed the agent of this chat. It keeps its name here, and no menu offers it.
      return [...agents,...isGone ? [{id:state.harness,name:state.harness,missing:true}] : []].map(({id,name,registered,missing,options:known}) => {
        const {models,levels} = id === state.harness ? choices() : readOptions(known);
        return {id,name,real:true,...missing && {missing},...registered?.icon && {shape:registered.icon},entries:models,models:models.map(({key}) => key),levels};
      });
    },
    levels:() => choices().levels,
    /** The skills and prompts for the plus menu. A new chat shows those that its agent told in a chat before. */
    commands:() => groupCommands(commands()),
    // choice: the model, the level and the levels of the model from the last launch.
    prepare(choice = {}) {
      usual = choice;
      wanted.model = choice.model;
      wanted.level = choice.level;
      showOptions();
      learn().catch(error => ui.unprepared(error.message));
    },
    changeAgent(id, choice) {
      state.harness = id;
      conversation.options = [];
      conversation.commands = [];
      conversation.audio = undefined;
      this.prepare(choice);
    },
    /** This new chat continues an earlier session of the chosen agent and folder. The session keeps its model and level. */
    adopt(id) {
      session = id;
      place = placeOf(state);
      offeredText.forget();
      usual = {};
      wanted.model = wanted.level = undefined;
      return this.restore();
    },
    // The choice waits for the session: before the first message, and while the agent sleeps.
    choose(name, value) {
      wanted[name] = value;
      if (!opening || conversation.exited || !conversation.turns.length) return;
      open().then(setOptions).catch(error => ui.failed(error.message)).finally(changed);
    },
    stop() {
      const {request} = conversation;
      if (request) link().answer(state.harness,request.id,request.cancelled);
      if (shownSession() && connecting) conversation.giveBackLocal();
      if (session) link().notify(state.harness,'session/cancel',{sessionId:session,...(facts()?.keeps && {_meta:{[KEEP_WAITING]:true}})});
      changed();
    },
    // Ends the process of the session. The next message starts it again.
    async sleep() {
      conversation.close();
      // A session that still starts closes as soon as it is there.
      await opening?.catch(() => {});
      if (!session) return conversation.closing = false;
      opening = undefined;
      closing = ask('session/close');
      await closing;
    },
    answer(text) {
      const {request} = conversation,result = request.answer(text);
      if (result) link().answer(state.harness,request.id,result);
      else conversation.showRequest();
      changed();
    },
    async restart() {
      if (fork) return;
      conversation.interrupt();
      if (session) await ask('session/close');
      conversation.exited = true;
      await open();
    },
    // Shows the end of our history first, and connects to the agent after that.
    // shown: gets whether there is something to show. asleep: the next message connects.
    // updatedAt: the last change of the session as its agent tells it, for a session from Open Session.
    // choice: the model and the level that the session must get.
    restore({updatedAt,asleep = false,choice,shown} = {}) {
      if (fork || !session) return (fork ? showSource() : showFormer()).then(() => {
        ui.connected();
        shown?.(true);
        return sendUnsent();
      },error => {
        ui.connected(error);
        throw error;
      });
      Object.assign(wanted,choice);
      return connect(async () => {
        // Without our history the agent tells the conversation.
        const page = await loadPart().catch(() => {}),hasHistory = !!page?.updates.length;
        const sleeps = asleep && hasHistory;
        transcripts.take(page?.transcripts);
        if (hasHistory) conversation.takePage(page);
        keepEntries(page?.entries);
        conversation.exited = sleeps;
        subagents.settle();
        subagents.follow();
        shown?.(hasHistory);
        if (sleeps) return follow();
        const {lines} = await link().history(state.harness,session);
        const told = lines.filter(line => !extensionLines.take(line) && !offeredText.isText(line));
        conversation.takePast(told.filter(line => !isBetween(line)));
        subagents.takePast(told);
        offeredText.takePast(lines);
        followFolder();
        lines.forEach(keepLine);
        follow();
        answerOwed();
        // The agent ended here, and another program continued the session. The journal does not have that part.
        const continued = conversation.exited && Date.parse(updatedAt) > Date.parse(lines.at(-1)?.time);
        if (continued) conversation.whole = false;
        await meet();
        const isOver = conversation.exited && !continued && (conversation.whole || hasHistory);
        // The page before this one asked for a replay that still goes on.
        if (conversation.isReplaying()) await (arrived = Promise.withResolvers()).promise;
        if (!isOver) await (conversation.whole ? setOptions() : start());
        showOptions();
      }).then(sendUnsent);
    }
  };
};
