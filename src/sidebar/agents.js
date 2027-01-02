// The states of the agents on the cards. The chat window owns the state of its agent. A chat that was not
// opened yet shows the state of its last turn.
const {agentOf,shown,mostUrgent,word:stateWord,fact,news,minutes,ASKS} = require('agents/state');
const light = '<span class="light" aria-hidden="true"></span>';
const windows = new Map(), announced = new Map();
let away = false, paused = false;

// Chats with a question in a reply. The turn of the agent can be over then, and the agent can sleep: an answer wakes it.
let calls = new Set();
const asksInReply = item => calls.has(item.id) && !item.parked && !['needs','failed'].includes(item.agent?.state);
function agentState(item) {
  if (isLauncher(item) || item.view) return '';
  return asksInReply(item) || pausedByFailures(item) && !item.parked ? 'needs' : shown(agentNow(item),item);
}
// An agent that stopped can wait for its helpers, but not for a fork. Only the tree knows them. After it said that its task is
// done, what still runs is only left there, such as a server.
function agentNow(item) {
  const {wait,...agent} = item.agent ?? {state:'idle'};
  if (agent.state !== 'idle' || agent.stopped || item.done || item.parked) return agent;
  return {...agent,wait:wait ?? helperWait(item)};
}
const HAS_WORK = ['needs','working','waiting','frozen'];
function helperWait(item) {
  const helpers = helpersOf(item).filter(helper => isHelper(helper) && HAS_WORK.includes(agentState(helper)));
  return helpers.length > 1 ? `Waits for ${helpers.length} helpers` : helpers.length ? 'Waits for '+helpers[0].name : undefined;
}
/** ids: all chats that have such a question now. */
function callUser(ids) {
  const before = calls;
  calls = new Set(ids);
  if (calls.size === before.size && calls.isSubsetOf(before)) return;
  patchAgents();
  for (const id of calls.difference(before)) {
    const item = get(id);
    if (!item?.awake || !asksInReply(item)) continue;
    $('#news').textContent = item.name+': '+ASKS;
    if (away) tellNews({id,name:item.name,text:ASKS,open:() => requestTopic(item)});
  }
}
// What an extension does in a chat now, such as "Speaking": {word, stop: {title, run}} by the ID of the chat.
const activities = new Map();
function markActivity(id, activity) {
  if (activity) activities.set(id,activity);
  else if (!activities.delete(id)) return;
  patchAgents();
}
const hushButton = item => activities.has(item.id) ? action('hush',activities.get(item.id).stop.title) : '';
function stateMark(id, state, quiet) {
  const label = stateWord(state,quiet);
  // A redraw keeps the light that is already lit.
  const steady = state && announced.get(id) === state;
  return {
    classes:[state && 's-'+state,steady && 'steady'].filter(Boolean).join(' '),
    word:label ? text('word',label) : ''
  };
}
// What the agent does, in words.
const aboutOf = item => !item.parked && !isLauncher(item) && !item.view && (asksInReply(item) ? ASKS : pausedByFailures(item) ? `The routine ${pausedByFailures(item).name} is paused after its failures` : fact(agentNow(item),item)) || '';
function openTitle(item, about = aboutOf(item)) {
  const others = workspace.others(item.id).map(id => get(id).name).join(', ');
  return `${item.parked ? 'Restore' : 'Open'} ${item.name}${others ? ' with '+others : ''}${about ? ' · '+about : ''}`;
}
function topicState(item) {
  const state = agentState(item);
  const {classes,word} = stateMark(item.id,state,item.agent?.quiet);
  const asleep = isLauncher(item) || !item.awake;
  const doing = activities.get(item.id);
  return {word:doing ? text('word',doing.word) : word,title:openTitle(item),
    classes:[classes,doing && 'does',asleep && 'asleep',state === 'done' && 'unread'].filter(Boolean).join(' ')};
}
// A folded project without a line of icons shows the most urgent state of its chats. The hidden ones show theirs in Hidden.
function groupState(item) {
  const chats = item.expanded || showsCrew(item) ? [] : topics(item).filter(chat => (isClownsRow(item) || !isInPanel(chat)) && (isHidden(item) || !isHidden(chat)) && (chat !== state.selected || agentState(chat) !== 'done'));
  const urgent = mostUrgent(chats.map(agentState));
  const about = {needs:'A chat needs you',failed:'A chat failed',done:'A chat has finished',
    frozen:'A chat is silent',working:'A chat is working',waiting:'A chat waits for something'}[urgent];
  const {classes,word} = stateMark(item.id,urgent);
  if (item.parked) {
    const back = topics(item,true).filter(chat => chat.closedWith === item.id).length;
    return {classes:'asleep',word,title:`Restore ${item.name}${back ? ' with '+chatCount(back) : ''}`};
  }
  // The row already shows the name.
  return {classes,word,title:(item.about || item.path || 'Project: '+item.name)+(about ? ' · '+about : '')};
}
function crewWords(item) {
  const crew = helpersOf(item);
  return crew.length ? ' with its '+listOf([crew.some(isHelper) && 'helpers',crew.some(isFork) && 'forks']) : '';
}
// A chat has × only while it rests, so a press by mistake stops no work. A project in use closes only from its menu.
function rowAction(item) {
  // A clown stays. Its menu archives it.
  if (isClownsRow(item) || isClown(item) && !item.parked) return '';
  if (canShow(item)) return action('show','Show '+item.name+' in its place again');
  const isReady = item.type === 'group' ? canClose(item) : !stopping.has(item);
  if (item.parked) return !isReady ? '' : item.type === 'group' ? action('park','Close '+item.name) : action('delete','Delete '+item.name);
  if (item.view) return action('park','Close '+item.name);
  if (isDraft(item)) return isBegun(item) ? action('park','Delete '+item.name) : '';
  if (item.type === 'group' || !rests(item)) return '';
  return action('park',(keepsClosed() ? 'Archive ' : 'Delete ')+item.name+crewWords(item));
}
// The chat in use is blue. The other chats of the open space are light blue.
function topicKinds(item) {
  const current = item === state.selected;
  return ['topic',crewSize(item) && 'owns',current && 'current',!current && workspace.open(item.id) && 'beside'];
}
// Change a row in place: a new state must not lose a click or the focus.
function patchState(row, {classes,word,title}, kinds) {
  const now = classes.split(' ').filter(name => name !== 'steady');
  // The light that blinks goes on, and the light of an old state does not start again.
  const steady = row.classList.contains('steady') && now.some(name => name.startsWith('s-') && row.classList.contains(name));
  const next = ['row',...kinds,...now,steady && 'steady'].filter(Boolean).join(' ');
  if (row.className !== next) row.className = next;
  const button = row.querySelector('.primary');
  if (button.title !== title) button.title = title;
  const old = row.querySelector('.word');
  if ((old?.outerHTML ?? '') === word) return;
  old?.remove();
  const fold = row.querySelector('.fold');
  if (fold) fold.insertAdjacentHTML('afterend',word);
  else button.insertAdjacentHTML('beforeend',word);
}
function patchAgents() {
  operation();
  if (activeHidden().length) return render();
  for (const row of tree.querySelectorAll('.row:not(.history)')) {
    const item = rowItem(row);
    if (item.type !== 'topic') {
      patchState(row,groupState(item),['group']);
      patchAction(row,item);
      continue;
    }
    patchState(row,rowState(item),topicKinds(item));
    patchHush(row,item);
    patchAction(row,item);
  }
  patchFolded();
  showAgents();
}
// An agent that works tells about each of its steps. That changes only the words on its own row, so all other rows wait for the
// next change of a state, or for this pause.
const WORDS_PAUSE = 1000;
let wordsTimer;
function patchWords(item) {
  const row = tree.querySelector(`.row[data-id="${item.id}"]`);
  if (row) patchState(row,rowState(item),topicKinds(item));
  wordsTimer ??= setTimeout(() => {
    wordsTimer = undefined;
    if (state) patchAgents();
  },WORDS_PAUSE);
}
/** What the rows show of this agent, without the words about its work. */
const markOf = item => JSON.stringify([agentState(item),item.agent?.state,!!item.agent?.quiet,!!item.agent?.stopped,item.awake,rowAction(item)]);
function patchHush(row, item) {
  const button = row.querySelector('[data-action=hush]'),next = hushButton(item);
  if (!!button === !!next) return;
  if (next) return row.querySelector('.primary').insertAdjacentHTML('afterend',next);
  const focused = root.activeElement === button;
  button.remove();
  if (focused) row.querySelector('.primary').focus();
}
function patchAction(row, item) {
  const next = rowAction(item),button = row.querySelector('[data-action=park],[data-action=delete],[data-action=show]');
  if (button?.dataset.action === /data-action="(\w+)"/.exec(next)?.[1]) return;
  const focused = button && root.activeElement === button;
  button?.remove();
  row.insertAdjacentHTML('beforeend',next);
  if (focused) row.querySelector('.primary').focus();
}
// A chat can come to rest without a new state of its agent, such as when a terminal ends. Its owners rest only with it.
function patchRest(item) {
  for (const chat of [item,...ancestors(item).filter(place => place.type === 'topic')]) {
    const row = tree.querySelector(`.row[data-id="${chat.id}"]`);
    if (row) patchAction(row,chat);
  }
}
// A chat tells about each of its steps, and only few of them change this. So the chats wait together.
const REST_PAUSE = 200,resting = new Set();
function restLater(item) {
  if (!resting.size) setTimeout(() => {
    const chats = [...resting];
    resting.clear();
    if (!state) return;
    chats.filter(({id}) => get(id)).forEach(patchRest);
    patchFolded();
  },REST_PAUSE);
  resting.add(item);
}
// The mark in the last line of a chat that is on the screen. While its page opens again with another session, there is none.
const workMark = id => workspace.shown(id)
  && shell.frame(id)?.contentDocument.querySelector('#chat .now:is(.s-working,.s-waiting) .harness');
// The same agent moves alike in the tree, on its tab and in the chat. In a folded chat or project it moves the icon above it.
function stage(id) {
  const icons = tree.querySelectorAll(`.row[data-id="${id}"]:is(.s-working,.s-needs,.s-waiting) .primary > :is(.harness,.project-icon),.dot[data-moves="${id}"]:is(.s-working,.s-needs,.s-waiting) > :is(.harness,.project-icon)`);
  const lights = tree.querySelectorAll(`:is(.row[data-id="${id}"],[data-moves="${id}"]).s-needs > .light`),here = workMark(id);
  return [...icons,...lights,...workspace.icons(id),...here ? [here] : []];
}
const perform = require('agents/performers').createTroupe(stage);
let performs = new Set();
function showAgents() {
  announced.clear();
  for (const item of [clownsRow(),...descendants(state.root)]) {
    announced.set(item.id,item.type !== 'topic' ? /s-(\w+)/.exec(groupState(item).classes)?.[1] : agentState(item));
  }
  const keys = [...new Set([...tree.querySelectorAll('.s-working')].map(({dataset}) => dataset.moves ?? dataset.id))];
  for (const {id} of topics(state.root)) if (!keys.includes(id) && workMark(id)) keys.push(id);
  workspace.paint();
  showOwners();
  const withState = name => [...announced.keys()].filter(id => announced.get(id) === name);
  const idling = withState('waiting');
  if (paused) perform([]);
  else perform(keys,withState('needs'),idling);
  performs = new Set([...keys,...idling.filter(id => get(id)?.agent?.state === 'working')]);
  showCalls();
}
// The button of a hidden tree glows when another chat needs the user.
function showCalls() {
  const button = workspace.toggle;
  if (!state) return;
  const others = topics(state.root).filter(item => item !== state.selected).map(agentState);
  const needs = others.filter(name => name === 'needs').length,failed = others.filter(name => name === 'failed').length;
  const waits = !mount.hidden ? '' : needs ? 'needs' : failed ? 'failed' : '';
  if (waits) button.dataset.waits = waits;
  else delete button.dataset.waits;
  const why = [needs && callText('needs',needs),failed && callText('failed',failed)].filter(Boolean).join(', ');
  const title = button.title.split(' · ')[0]+(waits ? ' · '+why : '');
  if (button.title !== title) button.title = title;
}
function updateAgent(session, item) {
  const next = session.demo.agent(),last = item.agent ?? {state:'idle'};
  windows.set(item,session);
  const rests = session.demo.takeRest?.();
  if (rests !== undefined && item.awake === rests) {
    item.awake = !rests;
    patchAgents();
  }
  if (JSON.stringify(next) === JSON.stringify(last)) {
    // An agent that only connects moves in its chat, but it does no work.
    if (performs.has(item.id) !== (next.state === 'working' || !!workMark(item.id))) showAgents();
    // A background terminal does not change the state of its agent.
    if (canShow(item) && keepsInSight(item)) render();
    else restLater(item);
    return;
  }
  const mark = markOf(item);
  item.agent = next;
  if (next.state === 'working') item.awake = true;
  const changed = next.state !== last.state;
  // A chat without marks, such as one of the samples, is done after each reply.
  if (changed && !doneTimes(item)) item.unread = next.state === 'idle' && last.state === 'working' && !next.stopped;
  if (changed && !doneTimes(item) && item.unread) tellFinished(item);
  if (isRead(item)) markRead(item);
  if (markOf(item) === mark && !activeHidden().length) patchWords(item);
  else patchAgents();
  // The question about the work is out of date.
  if (changed && confirming?.item === item) closeConfirm(true);
  if (!changed || !(agentState(item) === 'done' || news(next))) return;
  $('#news').textContent = item.name+': '+fact(next,item);
  if (news(next) && away) tellNews({id:item.id,name:item.name,text:news(next),open:() => requestTopic(item)});
}
// An agent also stops to wait for a build or a helper. So the agent itself says that its task is done, and its host keeps
// the time. The times of each machine, by the session. A machine with an older host has none.
const doneOn = new Map();
const doneTimes = item => shell.isReal(item) ? doneOn.get(shell.sessionOf(item).machine) : undefined;
// A routine of a clown can end with an important result, and the clown itself did nothing then.
const doneTime = item => [doneTimes(item)?.get(sessionKey(shell.sessionOf(item))) ?? '',importantTime(item)].sort().at(-1) || undefined;
function followDone(item) {
  const time = doneTime(item);
  if (item.done === time) return;
  item.done = time;
  item.unread = isUnread(item);
  if (item.unread) tellFinished(item,time);
}
function showDone(done, machine) {
  if (!done) return doneOn.delete(machine);
  doneOn.set(machine,new Map(done.map(({agent,session,time}) => [sessionKey({agent,session,machine}),time])));
  for (const item of [...topics(state.root),...topics(state.root,true)]) {
    if (!shell.isReal(item) || shell.sessionOf(item).machine !== machine) continue;
    followDone(item);
  }
  readChat();
}
// read: the time of the last result that the user read, in any window. It never goes back.
const isUnread = item => !!item.done && !item.parked && !(item.read >= item.done);
function readUntil(item, time) {
  if (!time || item.read >= time) return;
  item.read = time;
  if (item.done) item.unread = isUnread(item);
}
// A chat can be done before its last words come, so the user reads it only when the agent rests.
function markRead(item) {
  if ((item.agent?.state ?? 'idle') !== 'idle') return;
  item.unread = false;
  // A chat that comes from the search was done long ago.
  if (!doneTimes(item)) return;
  item.done = doneTime(item);
  readUntil(item,item.done);
}
// The user reads the chats on the screen only while the window is in front.
const isRead = item => !away && workspace.shown(item.id);
function readChat() {
  for (const item of topics(state.root)) if (item.unread && isRead(item)) markRead(item);
  patchAgents();
}
