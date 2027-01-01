// Reads the conversation of one session with a real agent into the form that the chat shows. It knows only
// the lines of the journal, so a live session and one from the history go the same way. A replay of the
// conversation gets a reader of its own, see real/conversation.
const createSteps = require('real/steps');
const createCursors = require('real/cursors');
const createPlans = require('real/plans');
const createWaiting = require('real/waiting');
const {createSilence,isPause} = require('real/silence');
const {isLoginError,needLogin} = require('real/login-needed');
const {limitOf,quietUntil,waitFor} = require('limits/used-up');
const {createNotices} = require('real/notices');
const readSpending = require('real/spending');
const {isWaiting} = require('notice/words');
const {isRequest,readRequest} = require('real/requests');
const {logUnread} = require('real/messages');
const {readable} = require('agents/failure-words');
const {foldSkill} = require('real/commands');
const readAgentMessages = require('real/agent-message');
const readSuggestions = require('real/suggestions');
const {writeMarkdown} = require('real/content');
const attachedFile = require('message/attached-file');
const voiceText = require('speech/voice-text');

const DELIVERY = 'app.circus/delivery';
const EXTENSION_TEXT = 'app.circus/customType';
const TIME = 'app.circus/time';
const HISTORY = 'app.circus/history';
const WORK_LINE = 'app.circus/workLine';
const WORK_PART = 'app.circus/workPart';
const FOLDER = 'app.circus/folder';
const AUDIO = 'app.circus/audio';
const FROM_CORE = 'app.circus/fromCore';
const CORE_STOPPED = 'Exited: Circus Core stopped the terminal';
const TASK_AGAIN = 'app.circus/taskAgain';
// The core writes with such an ID what a terminal sends to the agent.
const TERMINAL = 'circus-terminal/';
const COMPACTION_REASON = 'app.circus/compactionReason';
const TOKENS_BEFORE = 'app.circus/tokensBefore';
const FIRST_KEPT = 'app.circus/firstKept';
const STOP_NOTES = {max_tokens:'The reply reached the length limit.',max_turn_requests:'The agent reached the limit of its steps.'};
// These ends of the work are failures. Without a reason from the agent, the chat knows only that there was an error.
const STOPPED = 'The agent stopped with an error';
const FAILURES = {error:'The model did not answer',refusal:'The model refused to continue'};

const clockText = at => new Date(at).toTimeString().slice(0,8);
const textOf = content => [content].flat().map(part => part.text ?? `[${part.type}]`).join('');
// The agent host keeps the recording as a file on the machine of the agent.
const isKeptRecording = ({type,mimeType}) => type === 'resource_link' && /^audio\//.test(mimeType);
const isMedia = part => ['image','audio'].includes(part.type) || isKeptRecording(part);
const isCommand = text => /^\/compact\b/.test(text);

// The chat measures time on its own clock: toClock gives its time for a time of the journal.
// showPicture gives the text that stands for a picture or a recording in a message of the user, and showFile the one for a
// file on the machine of the agent. placeWords(text, id) puts recordings in the place of their words, and
// recordingKept(reference, path) hears where the host keeps one, see speech/transcripts.js.
module.exports = function createReader({folder:startFolder = '~',toClock = at => at,showPicture = () => '[image]',showFile = attachedFile.place,placeWords:placeRecordings = text => text,recordingKept = () => {}} = {}) {
  const placeWords = (text, id) => placeRecordings(voiceText.withoutConversation(text),id);
  let folder = startFolder,now,cancelling = false;
  // A replay comes at once, long after the conversation, and only some agents tell its times.
  let replaying = false,dated = true;
  // The agent wrote its reply or stopped, so the next message begins something new.
  let replied = false;
  // The agent told that it rests. An extension can still ask something then.
  let isIdle = false;
  // The agent began to work while messages wait for it. Either one of them starts a turn, or the last turn goes on.
  let begins = false;
  const stamp = () => dated ? clockText(now) : '';
  const steps = createSteps({folder:() => folder,toClock,stamp}),notices = createNotices({toClock,stamp});
  // An agent tells a notice without a time only when it happens, so in a replay it does not belong to the old turn.
  let early = [];
  const session = {turns:[],queue:[],paused:false,returned:[],options:[],commands:[],title:'',
    // Whether the agent hears recordings, if it told it for this session.
    audio:undefined,usage:undefined,compaction:undefined,closing:false,exited:false,
    // The host does not hear the agent any more, but the agent works on.
    lost:false,
    // The time of the last news from the agent, see real/silence.
    heard:undefined,
    request:undefined,
    // What the user can write next, as the agent told it last: texts. The next message ends them.
    suggestions:undefined,
    // The steps that got a line and are not drawn with it yet.
    lined:[],
    // The answers to requests that ended without the user: {id, result}. The chat sends them, and nobody else does.
    owed:[],
    // Where the agent can fork the session or take it back.
    cursors:createCursors(),
    plans:createPlans(),
    // The chat has a replay of the conversation or all of it.
    whole:false,
    // The agent has not answered the request for the replay yet.
    replays:false,
    // A long conversation comes from its end. The part before this place loads later.
    before:undefined,
    // The number of the first turn. The others keep their numbers when older turns come in front.
    first:0};
  const silence = createSilence({session,isApart:steps.background.isAbout});
  // The state after a replay tells again about work that began before.
  let isStateOld = false;
  const {queue,returned} = session;
  let {turns} = session;
  const prompts = new Map(),questions = new Map(),texts = new Map(),compactions = new Map(),callTurns = new Map();
  // The items that this reader did not read itself, with their turns.
  const others = new Map();
  // Messages that the agent has not shown yet, in the order in which they were sent.
  const sent = [];
  const waiting = createWaiting({prompts,sent,queue,read:(content, id) => placeWords(messageOf(content),{prompt:id}),takeBack(entry) {
    const at = turns.indexOf(entry.turn);
    if (at >= 0) turns.splice(at,1);
    entry.turn = undefined;
  }}),{forget} = waiting;
  const last = () => turns.at(-1);
  const show = part => isKeptRecording(part) ? voiceText.write(part.uri.replace(/^file:\/\//,'')) : showPicture(part);
  // A picture stands in a paragraph of its own.
  const messageOf = content => {
    const parts = [content].flat();
    const wordsOf = part => attachedFile.replaceLines(foldSkill(textOf(part)),showFile);
    if (!parts.some(isMedia)) return wordsOf(parts);
    return parts.map(part => isMedia(part) ? `\n\n${show(part)}\n\n` : wordsOf(part)).join('').trim();
  };

  function startTurn(user, receipt, turn = {}) {
    if (last() && last() !== turn) leave(last());
    // A replay can tell the plans before the messages.
    if (!replaying) session.plans.dropFinished();
    Object.assign(turn,{user,t:stamp(),at:now,tools:[],thoughts:[],responses:[],messages:[],...(receipt && {receipt})});
    if (last() !== turn) turns.push(turn);
    replied = false;
    session.suggestions = undefined;
    silence.begin(now);
    work(turn);
    return turn;
  }
  function work(turn) {
    begins = isIdle = false;
    if (turn.working || turn.waits) return;
    if (dated) turn.started ??= toClock(now);
    turn.working = true;
    for (const key of ['notice','fault','reason','failure','limit','login','quiet','pauses']) delete turn[key];
  }
  function rest(turn) {
    turn.working = turn.streaming = turn.thinking = false;
    for (const key of ['waits','quiet','pauses']) delete turn[key];
  }
  // The chat shows a failure with its button only in the last turn.
  function leave(turn) {
    rest(turn);
    notices.end(turn,'ended');
    if (!turn.fault) return;
    turn.notice = turn.reason ?? (turn.failure ?? 'The agent exited unexpectedly') + '.';
    for (const key of ['fault','reason','failure','login']) delete turn[key];
  }
  // The agent is still there, but its work ended before its end.
  function fail(turn, {failure,reason}) {
    Object.assign(turn,{fault:'model',failure,reason:reason && readable(reason)});
    if (turn.started !== undefined) turn.spent = Math.max(0,Math.round((toClock(now) - turn.started) / 1000));
    delete turn.notice;
  }
  const isBusy = () => begins || !!last() && (last().working || !!last().waits) || !!session.compaction;
  // The agent has no login. after: see real/login-needed.
  function stopForLogin(turn, failure, after) {
    fail(turn,failure);
    needLogin(turn,turn.reason,after);
  }
  // failure: {failure, reason}, the heading of its card and the text of the agent. error: what the agent told about the end.
  // A used up limit is no failure, see limits/used-up. afterLogin: what comes next when the login is missing.
  function finish(notice, failure, error, afterLogin = 'go-on') {
    const cancelled = cancelling;
    cancelling = begins = false;
    questions.clear();
    session.request = undefined;
    steps.end(now,cancelled);
    if (!last()) return;
    rest(last());
    notices.end(last(),failure && !cancelled ? 'failed' : 'ended');
    if (cancelled) last().notice = 'Stopped.';
    else if (failure && isLoginError(error)) stopForLogin(last(),failure,afterLogin);
    else if (failure) fail(last(),failure);
    else if (notice) last().notice = notice;
    const limit = !cancelled && limitOf(error,now);
    if (limit) last().limit = limit;
  }

  // The page knows its own message before the journal does, so the same prompt can come twice.
  // local: the agent host does not have the message yet.
  // told: what other agents say in it. The user did not write it, so it does not wait in the queue and never comes back
  // to the message field.
  function prompt(id, text, {mode = 'steer',at = Date.now(),turn,local = false,told,talk} = {}) {
    const known = prompts.get(id);
    if (known) {
      known.local &&= local;
      markTalk(known,talk);
      return;
    }
    now = at;
    session.suggestions = undefined;
    const entry = {id,value:text,mode,at,local,command:isCommand(text),...(told && {told}),...(talk && {talk})};
    prompts.set(id,entry);
    if (entry.command) return;
    if (told) return sent.push(entry);
    if (isBusy() && !turn) waiting.add(entry);
    else {
      sent.push(entry);
      entry.turn = startTurn(text,undefined,turn);
    }
    markTalk(entry,talk);
  }
  // talk: what the message is in a voice conversation, see talkOf() in speech/voice-text.js.
  function markTalk(entry, talk) {
    if (!talk) return;
    entry.talk = talk;
    if (entry.turn) entry.turn.talk = talk;
  }
  function deliver(entry) {
    if (!entry.turn) entry.turn = startTurn(entry.value,entry.mode);
    markTalk(entry,entry.talk);
    forget(entry);
    return entry.turn;
  }
  // The file of the agent host stays, and the attachment of this window goes with the window.
  function keepRecording(turn, text) {
    if (!voiceText.isIn(text)) return;
    const before = voiceText.addresses(turn.user);
    turn.user = text;
    voiceText.addresses(text).forEach((address,at) => before[at] !== address && recordingKept(before[at],address));
  }
  // Extensions keep data about a message by its ID.
  function knowMessage(id, turn, more) {
    turn.messageId = id;
    texts.set(id,{turn,...more});
  }
  function takeUserMessage(id, given) {
    const known = texts.get(id),text = placeWords(given,{message:id}),talk = voiceText.talkOf(given);
    // Codex starts with an empty message and sends its text after that.
    if (known) {
      markTalk(known,talk);
      if (!known.foreign) return keepRecording(known.turn,text);
      known.turn.user = placeWords(known.turn.user + given,{message:id});
      const told = readAgentMessages(known.turn.user);
      if (!told) return;
      known.turn.user = '';
      return takeAgentMessages(id,told,known.turn);
    }
    const words = voiceText.comparable(text);
    const taken = sent.filter(({isKept}) => !isKept),own = taken.find(({value}) => voiceText.comparable(value) === words);
    const told = own ? own.told : readAgentMessages(text);
    const entry = own ?? (text ? taken.find(entry => !!entry.told === !!told) : taken[0]);
    if (told || entry?.told) {
      forget(entry);
      takeAgentMessages(id,told ?? entry.told);
    } else if (entry) {
      const turn = deliver(entry);
      markTalk(entry,talk);
      knowMessage(id,turn);
      keepRecording(turn,text);
    } else if (text && !isCommand(text)) {
      knowMessage(id,startTurn(text),{foreign:true});
      markTalk(texts.get(id),talk);
    }
  }
  // A message of another agent stands in the work of this one, not in the place of the user. After a reply it starts a
  // turn: a replay does not tell that the work ended there.
  function takeAgentMessages(id, told, turn = isBusy() && last() && !replied ? last() : startTurn('')) {
    const items = told.map(message => ({...message,agentId:id,at:now,t:stamp()}));
    turn.messages.push(...items);
    texts.set(id,{turn,item:items[0]});
  }
  function readUserMessage({messageId,content,_meta}) {
    takeUserMessage(messageId,messageOf(content ?? []));
    takeTaskAgain(messageId,_meta?.[TASK_AGAIN]);
  }
  // After a compaction the next message brings the agent its task. The user did not write that part.
  function takeTaskAgain(id, text) {
    const turn = text && texts.get(id)?.turn;
    if (!turn || turn.messages.some(({agentId,isTaskAgain}) => isTaskAgain && agentId === id)) return;
    turn.messages.push({...readAgentMessages.taskAgain(text),agentId:id,at:now,t:stamp()});
  }
  function promptAnswered(entry, {result,error}) {
    if (entry.told) {
      if (!error && sent.includes(entry)) takeAgentMessages(result?.messageId ?? entry.id,entry.told);
      return forget(entry);
    }
    if (!error) {
      if (sent.includes(entry)) deliver(entry);
      if (result?.messageId && entry.turn) knowMessage(result.messageId,entry.turn);
      return;
    }
    const waited = queue.includes(entry);
    forget(entry);
    if (entry.isWithdrawn) return;
    if (waited) returned.push(entry);
    else if (entry.turn === last() && !last()?.fault) finish(undefined,{failure:STOPPED,reason:error.message},error,'send');
  }

  // A text comes in parts. Parts of a known text go to its turn, also when a new turn already began.
  function takeText(kind, id, content, whole) {
    let entry = texts.get(id);
    if (!entry) {
      if (!last()) startTurn('');
      const turn = last(),item = {agentId:id,at:now,text:'',[kind === 'responses' ? 'rt' : 't']:stamp()};
      turn[kind].push(item);
      texts.set(id,entry = {turn,item});
      replied = kind === 'responses';
    }
    const text = (kind === 'responses' ? writeMarkdown : textOf)(content);
    entry.item.text = whole ? text : entry.item.text + text;
    // A last part can come after the end of the work.
    if (begins && entry.turn === last()) work(last());
    if (whole || entry.turn !== last() || !entry.turn.working) return;
    entry.turn.streaming = kind === 'responses';
    entry.turn.thinking = kind === 'thoughts';
  }
  // A small model writes one line about finished work, and one about each part of long work. The first step keeps
  // both. A line can come long after the step, also for a part that this chat has not loaded.
  function takeLines(id, lines) {
    const step = texts.get(id)?.item ?? steps.find(id) ?? others.get(id)?.item;
    if (!step) return;
    // A script is one step, and a part of the work can begin in the middle of it. The first part keeps its line.
    const isInside = step.members?.includes(id);
    for (const [name,line] of Object.entries(lines)) if (!isInside || !step[name]) step[name] = line;
    return step;
  }
  function takeNote(name, content) {
    if (!last()) startTurn('');
    last().tools.push(steps.note(name,content,now));
  }
  function takeNotice(update) {
    if (replaying && !dated) return early.push({update,at:now});
    // A notice does not mean that the agent works.
    if (!last()) {
      const wasIdle = isIdle,turn = startTurn('');
      rest(turn);
      delete turn.started;
      isIdle = wasIdle;
    }
    notices.take(last(),update,now);
  }
  function takeCall(update) {
    const call = steps.updateCall(update,now);
    if (last()) last().streaming = last().thinking = false;
    if (!call) return;
    if (call.parent) return callTurns.set(call.id,callTurns.get(call.parent.id));
    if (!last()) startTurn('');
    if (begins) work(last());
    last().tools.push(call.step);
    replied = false;
    callTurns.set(call.id,last());
  }
  function takeState({state,stopReason,error,background}) {
    steps.background.setListed(background,now);
    isIdle = state === 'idle';
    // The work ended with the close.
    if (session.closing) return;
    if (state === 'running' && !isStateOld && !isBusy()) silence.begin(now);
    isStateOld = false;
    if (state === 'running' && last() && !session.compaction) {
      if (sent.some(({isKept}) => !isKept)) begins = !last().working;
      else work(last());
    }
    if (state === 'idle') {
      // The agent stopped on these words, see finalTexts() in chat.js.
      const response = replied && last()?.responses.at(-1);
      if (response) response.isFinal = true;
      replied = true;
      if (stopReason === 'cancelled') cancelling = true;
      // The end of the agent and a lost agent have a note of their own.
      const gone = session.exited || session.lost;
      const reason = error?.message,failure = stopReason === 'error' && !reason ? STOPPED : FAILURES[stopReason];
      finish(STOP_NOTES[stopReason],failure && !gone ? {failure,reason} : undefined,gone ? undefined : error);
    }
  }
  // Not every agent tells the reason, the size or the first message that stays. The last one comes after the end.
  function takeCompaction({compactionId,status,summary,error,_meta}) {
    const known = compactions.get(compactionId) ?? {summary:'',at:now,facts:{}};
    compactions.set(compactionId,known);
    for (const [name,key] of [['reason',COMPACTION_REASON],['tokensBefore',TOKENS_BEFORE],['keptId',FIRST_KEPT]]) {
      if (_meta?.[key] !== undefined) known.facts[name] = _meta[key];
    }
    if (known.entry) Object.assign(known.entry,known.facts);
    if (summary) known.summary = textOf(summary);
    if (!status || known.ended) return;
    if (['pending','in_progress'].includes(status)) {
      session.compaction = known;
      return;
    }
    known.ended = true;
    session.compaction = undefined;
    const outcome = status === 'completed' ? (known.summary ? {summary:known.summary} : {empty:true})
      : status === 'cancelled' ? {cancelled:true} : {error:error?.message ?? 'The compaction failed'};
    known.entry = {...outcome,...known.facts,at:now,time:stamp()};
    if (last()) (last().compactions ??= []).push(known.entry);
  }
  // The agent went back to this place and forgot what came after it. It ended its work for that.
  function rewind({cursorId}) {
    const {position,messageId} = session.cursors.placeOf(cursorId) ?? {},place = texts.get(messageId) ?? others.get(messageId);
    const at = turns.indexOf(place?.turn);
    if (at < 0) return;
    const gone = new Set(turns.splice(position === 'before' && !place.item ? at : at + 1));
    for (const known of [texts,others]) for (const [id,{turn}] of known) {
      if (!gone.has(turn)) continue;
      known.delete(id);
      session.cursors.forget(id);
    }
    for (const [id,turn] of callTurns) if (gone.has(turn)) callTurns.delete(id);
    for (const entry of sent.filter(({turn}) => gone.has(turn))) forget(entry);
    cancelling = false;
    session.compaction = session.suggestions = undefined;
    replied = true;
    finish();
  }
  function addSummary({compactionId,content}) {
    const known = compactions.get(compactionId);
    if (known) known.summary += textOf(content);
  }

  function startReplay() {
    session.replays = replaying = true;
  }
  function endReplay(update) {
    if (!replaying) return;
    replaying = false;
    isStateOld = true;
    session.before = update?._meta?.[HISTORY]?.before ?? undefined;
    dated = true;
    cancelling = false;
    // The next state tells whether the work goes on, with its open calls and questions.
    if (last()) rest(last());
    for (const {update,at} of early.splice(0)) {
      now = at;
      takeNotice(update);
    }
    showRequest();
  }
  function addOlder({updates,before}) {
    const older = createReader({folder,toClock,showPicture,showFile,placeWords:placeRecordings,recordingKept}),time = new Date(now ?? Date.now()).toISOString();
    const id = 0,replay = {method:'session/resume',params:{replayFrom:{type:'start'}}};
    older.take({time,direction:'to_agent',message:{id,...replay}});
    for (const update of updates) older.take({time,message:{method:'session/update',params:{update}}});
    older.take({time,message:{id,result:{}}});
    older.take({time,message:{method:'session/update',params:{update:{sessionUpdate:'state_update',state:'idle'}}}});
    older.readWritten();
    for (const [id,known] of older.items()) others.set(id,known);
    session.cursors.keep(older.cursors);
    turns.unshift(...older.turns);
    session.first -= older.turns.length;
    session.before = before ?? undefined;
  }
  // Each known message and step by its ID: {turn,item}. A message of the user has no item.
  function *items() {
    yield *others;
    yield *texts;
    for (const [id,turn] of callTurns) yield [id,{turn,item:steps.find(id)}];
  }
  // Items of the reader before, so that a late line finds them.
  function keep(known) {
    const own = new Set([...items()].map(([id]) => id));
    for (const [id,item] of known) if (!own.has(id)) others.set(id,item);
  }
  // The chat keeps the turns that it already shows. kept: the turn of the chat for a turn of this reader.
  function adopt(shown, kept) {
    turns = session.turns = shown;
    const lists = [...texts.values(),...others.values(),...prompts.values()];
    for (const known of lists) known.turn = kept.get(known.turn) ?? known.turn;
    for (const [id,turn] of callTurns) callTurns.set(id,kept.get(turn) ?? turn);
  }
  function readTime({_meta}) {
    dated = !!_meta?.[TIME];
    if (dated) now = Date.parse(_meta[TIME]);
  }

  const updates = {
    user_message:readUserMessage,
    user_message_chunk:readUserMessage,
    agent_message({messageId,content,_meta}) {
      const extension = _meta?.[EXTENSION_TEXT];
      if (extension) takeNote(extension,content ?? []);
      else takeText('responses',messageId,content ?? [],true);
    },
    agent_message_chunk:({messageId,content}) => takeText('responses',messageId,content),
    agent_thought:({messageId,content}) => takeText('thoughts',messageId,content ?? [],true),
    agent_thought_chunk:({messageId,content}) => takeText('thoughts',messageId,content),
    tool_call_update:takeCall,
    tool_call_content_chunk:update => steps.addContent(update,now),
    notice:takeNotice,
    terminal_update:update => steps.updateTerminal(update,now),
    terminal_output_chunk:steps.addOutput,
    subagent_update:update => steps.background.takeSubagent(update,now),
    state_update:takeState,
    replay_complete:endReplay,
    cursor_update:session.cursors.take,
    session_rewound:rewind,
    // The plans of the journal can take the place of these.
    plan_update:update => session.plans.take(update),
    plan_removed:update => session.plans.remove(update),
    compaction_update:takeCompaction,
    compaction_summary_chunk:addSummary,
    usage_update(update) {
      const {used,size} = update;
      if (size) session.usage = {used:used ?? 0,size};
      session.spent = readSpending(session.spent,update);
    },
    session_info_update({title,_meta}) {
      session.title = readAgentMessages.readTitle(title) || session.title;
      moveTo(_meta?.[FOLDER]);
      session.audio = _meta?.[AUDIO] ?? session.audio;
    },
    config_option_update({configOptions}) { session.options = configOptions; },
    available_commands_update({availableCommands}) { session.commands = availableCommands; },
    prompt_suggestions_update(update) { session.suggestions = readSuggestions(update); }
  };

  function readUpdate(update) {
    const read = updates[update.sessionUpdate];
    if (read) read(update);
    else logUnread(update.sessionUpdate);
  }

  // The agent works in this folder now.
  function moveTo(place) {
    if (place) folder = session.folder = place;
  }
  function showRequest() {
    session.request = [...questions.values()][0];
    const turn = last();
    if (!turn) return;
    if (session.request) {
      rest(turn);
      turn.waits = session.request.waits();
    } else if (turn.waits) {
      delete turn.waits;
      turn.working = !isIdle;
    }
  }
  // A subagent asks the user in this chat, because its own session has no message field.
  function askFor(request) {
    if (questions.has(request.id)) return;
    questions.set(request.id,request);
    showRequest();
  }
  // The agent does not wait for the user any more. It still gets an answer, because each request has one.
  function closeRequest(request, result) {
    if (!request) return;
    silence.begin(now);
    questions.delete(request.id);
    session.owed.push({id:request.id,result});
    showRequest();
  }
  function requestAnswered(request, result) {
    silence.begin(now);
    questions.delete(request.id);
    if (request.denied(result ?? {})) steps.deny(request.callId);
    const note = request.note(result ?? {});
    if (note && last()) last().responses.push({at:now,rt:clockText(now),text:note});
    showRequest();
  }

  // Keeps in the last turn how long the agent is silent. now: on the clock of the journal. isAway: nobody hears the agent
  // now. resetOf: tells when a used up limit is over, see limits/source. hasOthers: it waits for its subagents. Returns whether
  // this changed.
  function markQuiet(now, isAway, resetOf = () => {}, hasOthers = false) {
    const turn = last();
    if (!turn) return false;
    // A compaction has a line and a time of its own. An agent that starts has not heard of the work yet.
    const isHeard = isBusy() && !turn.waits && !session.compaction && !turn.starting && !turn.sending
      && !isAway && !session.exited && !session.lost && !session.closing;
    const seen = () => JSON.stringify([turn.quiet,turn.pauses,turn.notice,turn.fault]),before = seen();
    const reset = isHeard && turn.notices?.some(isWaiting) && resetOf();
    const quiet = reset ? quietUntil(reset,now,{continues:true}) : isHeard ? silence.quietAt(now,() => runningCall(turn)) : isBusy() ? undefined : waitFor(turn,now,resetOf);
    if (quiet) turn.quiet = quiet;
    else delete turn.quiet;
    if (isBusy() && !turn.waits && (hasOthers || isHeard && isPause(runningCall(turn),now))) turn.pauses = true;
    else delete turn.pauses;
    return seen() !== before;
  }
  function runningCall(turn) {
    const step = turn.tools.findLast(({live,agentId}) => live && !steps.background.has({id:agentId}));
    return step && steps.runningIn(step);
  }

  // The user takes the message out of the queue, here or in another window.
  function withdraw(id) {
    const entry = prompts.get(id);
    if (!entry || !queue.includes(entry)) return;
    entry.isWithdrawn = true;
    // Without it here, the page does not send it any more.
    if (entry.local) prompts.delete(id);
    forget(entry);
    return entry;
  }

  const requests = new Map();
  function fromPage(message) {
    const {id,method,params} = message;
    if (!method) {
      session.owed = session.owed.filter(own => own.id !== id);
      const request = questions.get(id);
      if (request) requestAnswered(request,message.result);
    } else if (method === 'session/cancel') cancelling = isBusy();
    else if (method === '$/cancel_request') withdraw(params.requestId);
    else if (method === 'session/prompt') {
      const mode = ['follow_up','queue'].includes(params._meta?.[DELIVERY]) ? 'follow-up' : 'steer';
      const given = messageOf(params.prompt),text = placeWords(given,{prompt:id});
      // The owner of a helper writes to it as the user does: the core does not mark that, but the text names the owner.
      const isTold = params._meta?.[FROM_CORE] || String(id).startsWith(TERMINAL);
      prompt(id,text,{mode,at:now,talk:voiceText.talkOf(given),told:isTold ? readAgentMessages(text) : undefined});
    } else if (id !== undefined) {
      requests.set(id,message);
      if (method === 'session/close') close();
      if (params?.cwd) folder = params.cwd;
      if (params?.replayFrom) startReplay();
      if (params?.replayFrom || method === 'session/new') session.whole = true;
    }
  }
  function fromAgent(message) {
    const {id,method,params} = message;
    if (method === 'session/update') {
      const {update} = params;
      if (replaying) readTime(update);
      const {[WORK_LINE]:line,[WORK_PART]:part} = update._meta ?? {};
      const lines = (line || part) && {...(line && {line}),...(part && {part})};
      // Without anything else the update is only about the lines.
      if (!lines || update.content || update.status) {
        silence.take(update,now);
        if (!steps.background.isAbout(update)) notices.hear(last(),update,now);
        readUpdate(update);
      }
      const step = lines && takeLines(update.toolCallId ?? update.messageId,lines);
      if (step) session.lined.push(step);
      return;
    }
    if (isRequest(method)) {
      // The request can tell more about its call than the updates before it.
      if (params.subject?.type === 'tool_call') takeCall(params.subject.toolCall);
      questions.set(id,readRequest(message,{folder,askedBy:steps.askedBy}));
      return showRequest();
    }
    if (method === '$/cancel_request') {
      const request = questions.get(params.requestId);
      return closeRequest(request,request?.cancelled);
    }
    if (method === 'elicitation/complete') {
      const request = [...questions.values()].find(({link}) => link !== undefined && link === params.elicitationId);
      return closeRequest(request,request?.completed);
    }
    if (method === '_app.circus/outbox') {
      session.paused = params.isPaused;
      return waiting.take(params.prompts,now);
    }
    if (method) return logUnread(method);
    if (prompts.has(id)) return promptAnswered(prompts.get(id),message);
    const request = requests.get(id);
    if (!requests.delete(id)) return;
    if (request.method === 'session/close') session.closing = false;
    if (request.params?.replayFrom) {
      endReplay();
      session.replays = false;
      session.whole = !message.error;
    }
    if (message.error) return;
    moveTo(message.result?._meta?.[FOLDER]);
    session.audio = message.result?._meta?.[AUDIO] ?? session.audio;
    if (message.result?.configOptions) session.options = message.result.configOptions;
    if (message.result?.availableCommands) session.commands = message.result.availableCommands;
    // The answer to a close comes after the exit. The next message has to resume the session.
    session.exited = request.method === 'session/close';
    if (!session.exited) session.rests = false;
  }
  // The user ends the work and the agent.
  function close() {
    interrupt();
    session.compaction = undefined;
    session.closing = true;
  }
  function interrupt() {
    cancelling = isBusy();
    finish();
  }
  function exit() {
    if (session.replays) session.whole = session.replays = false;
    endReplay();
    const busy = isBusy();
    session.owed = [];
    session.exited = true;
    steps.background.forget();
    // The work ended with the close. A message from after it waits for the next start of the agent.
    if (session.closing) return;
    session.compaction = undefined;
    finish();
    // A message that no agent has yet waits for the next start.
    for (const entry of sent.filter(({local,isKept}) => !local && !isKept)) {
      if (queue.includes(entry)) returned.push(entry);
      forget(entry);
    }
    if (busy && last()) last().fault = 'exit';
  }

  // What the agent said since then is missing here.
  function lose() {
    if (session.closing || session.exited) return exit();
    session.lost = true;
    session.whole = false;
    doubt();
  }
  // The agent or its host is gone. Nobody can tell whether the agent still has what it did not show.
  function doubt() {
    for (const entry of sent) if (!entry.local) entry.isDoubtful = true;
  }

  return Object.assign(session,{
    prompt,exit,doubt,isBusy,markQuiet,showRequest,askFor,readWritten:steps.readWritten,commandsNow:steps.commands,terminals:() => session.exited ? [] : steps.background.list(),outputOf:steps.background.outputOf,attachTo:steps.background.attachTo,addOlder,items,adopt,keep,
    promptOf:id => prompts.get(id),
    withdraw,change:waiting.change,
    // The host keeps this message, and another reader knew it.
    keepWaiting(entry) {
      if (prompts.has(entry.id)) return;
      prompts.set(entry.id,entry);
      waiting.add(entry);
    },
    // The messages of the user that the agent has not shown yet.
    unanswered:() => [...prompts.values()].filter(entry => sent.includes(entry) && !entry.told || entry.command && entry.local),
    take({time,direction,message,text}) {
      now = Date.parse(time);
      if (text?.startsWith('Exited')) {
        // Circus Core puts an agent to sleep that rests, and nothing else ends it then.
        if (text.startsWith(CORE_STOPPED) && !isBusy()) session.rests = true;
        exit();
      }
      else if (text?.startsWith('Lost the connection')) lose();
      else if (direction === 'to_agent') fromPage(message);
      else if (message) fromAgent(message);
    },
    // The agent did not take the message.
    reject(id, {message,code}) {
      now = Date.now();
      if (prompts.has(id)) promptAnswered(prompts.get(id),{error:{message,code}});
    },
    // The session does not open without a login.
    needLogin(reason) {
      if (last() && !last().fault && !isBusy()) needLogin(last(),reason,'open');
    },
    // The message that waits for the login. It leaves the chat, because it goes to the agent as a new one.
    takeWaiting() {
      const turn = last();
      if (turn?.fault !== 'login' || turn.login.after !== 'send') return;
      turns.pop();
      return turn.user;
    },
    // The user gets the message back, because the agent host never got it.
    giveBack(id) {
      const entry = prompts.get(id);
      if (!entry?.local) return;
      prompts.delete(id);
      forget(entry);
      if (entry.turn) turns.splice(turns.indexOf(entry.turn),1);
      returned.push(entry);
    },
    // The user ended the work: the exit of the agent after that is no failure.
    interrupt() {
      now = Date.now();
      interrupt();
    },
    close() {
      now = Date.now();
      close();
    }
  });
};
