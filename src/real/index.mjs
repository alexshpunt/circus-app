// Sorts the journal of the agent host by session, so that a page gets only what a chat needs. The oldest lines go away
// when there are too many. Then a page that opens the chat asks the agent for its conversation.
import { findLasting,isEnd } from './lasting.mjs';

/** All lines together, in characters of JSON. Twenty busy chats write about 150 million in an hour. */
const LIMIT = 128 * 1024 * 1024;
const DELIVERY = 'app.circus/delivery';
const OUTBOX = 'app.circus/outbox';
/** The agent host keeps the key of a login out of its journal. */
const SECRET_LOGIN = 'app.circus/secretLogin';
const WITHDRAW = 'app.circus/withdraw';
const AUDIO = 'app.circus/audio';

const sessionKey = (agent, session) => agent + '\n' + session;

const isPrompt = ({message}) => message?.method === 'session/prompt';

/** Whether an agent tells something about itself. A line about a question that is over already is not for anybody. */
export const isNews = ({direction,message}) =>
  direction === 'from_agent' && !!message?.method && message.id === undefined && !message.params?.sessionId &&
  message.method !== '$/cancel_request' && message.method !== 'elicitation/complete';

// One object, because a change of the facts is another object.
const NO_FACTS = Object.freeze({options:[],commands:[],delivers:false,audio:false});

export class JournalIndex {
  /** The first number from which the journal has all lines. The ones before it are what still counts of older ones. */
  first = 1;
  #limit;
  /** The size of all lines, without the single ones. */
  #size = 0;
  #sizes = new WeakMap();
  /** By session: {lines, single, size}. The first `single` lines are what still counts of the ones before the others. */
  #sessions = new Map();
  #requests = new Map();
  #facts = new Map();
  /** By agent and method: the last message about the agent itself. */
  #news = new Map();

  constructor({limit = LIMIT} = {}) {
    this.#limit = limit;
  }

  /** What the last session of an agent told about its options and commands, how it takes messages during work and whether it hears recordings. */
  facts(agent) {
    return this.#facts.get(agent) ?? NO_FACTS;
  }
  /** The last message of each kind that names no session, such as the limits: [{agent, message, time}]. */
  news() {
    return [...this.#news.values()];
  }
  history(agent, session) {
    return this.#sessions.get(sessionKey(agent,session))?.lines ?? [];
  }
  /** The time from which no line of the session is missing. Nothing for a session without such lines. */
  since(agent, session) {
    const own = this.#sessions.get(sessionKey(agent,session));
    return own?.lines[own.single]?.time;
  }

  /** The facts stay: they describe the agents, not a host. */
  forgetLines() {
    this.#sessions.clear();
    this.#requests.clear();
    this.#size = 0;
  }

  /** Keeps a line and returns the lines that a chat can now get, each with its session. size: the length of its JSON. */
  take(line, size = 0) {
    this.#sizes.set(line,size);
    const kept = this.#sort(line);
    if (this.#size > this.#limit) this.#shorten();
    return kept;
  }
  #sort(line) {
    const {agent,message} = line;
    if (isEnd(line)) return this.#keepEnd(line);
    if (!message) return [];
    const opening = message.method === undefined && this.#takeRequest(agent,message.id);
    const session = opening ? opening.session ?? message.result?.sessionId : message.params?.sessionId ?? this.#endQuestion(line);
    if (message.method === undefined) this.#learn(agent,message);
    else if (message.id !== undefined) this.#requests.set(sessionKey(agent,message.id),{session,line});
    const update = message.params?.update;
    if (update?.sessionUpdate === 'config_option_update') this.#know(agent,{options:update.configOptions});
    if (update?.sessionUpdate === 'session_info_update') this.#knowAudio(agent,update._meta?.[AUDIO]);
    if (update?.sessionUpdate === 'available_commands_update') this.#knowCommands(agent,update.availableCommands);
    if (!session) {
      if (isNews(line)) this.#news.set(sessionKey(agent,message.method),{agent,message,time:line.time});
      return [];
    }
    // Only the answer names a new session. Its request belongs to the session too.
    const lines = opening && !opening.session ? [opening.line,line] : [line];
    const kept = lines.map(line => this.#keep(agent,session,line));
    if (opening && opening.line.message.params?.replayFrom && !message.error) this.#forgetBefore(agent,session,opening.line);
    return kept;
  }

  // The agent told the whole conversation again, so a chat would read the lines before it only to drop them. But a replay
  // does not have the messages that still wait for the agent.
  #forgetBefore(agent, session, line) {
    const own = this.#sessions.get(sessionKey(agent,session)),count = own.lines.lastIndexOf(line);
    if (count > 0) this.#cut(own,count,isPrompt);
  }
  // Quiet chats keep all of their lines, and the largest one loses half.
  #shorten() {
    const own = [...this.#sessions.values()].reduce((a, b) => b.size > a.size ? b : a);
    let count = own.single;
    for (let left = own.size; left > own.size / 2; count++) left -= this.#sizes.get(own.lines[count]);
    this.#cut(own,count);
  }
  #cut(own, count, stays = () => true) {
    const gone = own.lines.slice(0,count);
    for (const line of gone.slice(own.single)) this.#grow(own,-this.#sizes.get(line));
    const isOpen = line => {
      const request = this.#requests.get(sessionKey(line.agent,line.message.id));
      return request?.line === line && !request.isOver;
    };
    const lasting = findLasting(gone,isOpen).filter(stays);
    own.lines = lasting.concat(own.lines.slice(count));
    own.single = lasting.length;
  }
  #grow(own, size) {
    own.size += size;
    this.#size += size;
  }

  /**
   * The agent ends its own question. Such a line names only the question, so this returns its session. The question stays
   * here until its answer comes, because the answer names no session either.
   */
  #endQuestion({agent,direction,message:{method,params}}) {
    if (direction !== 'from_agent') return;
    let request;
    if (method === '$/cancel_request') request = this.#requests.get(sessionKey(agent,params.requestId));
    else if (method === 'elicitation/complete') request = [...this.#requests.values()].find(({line}) =>
      line.agent === agent && line.message.method === 'elicitation/create' && line.message.params.elicitationId === params.elicitationId);
    if (request) request.isOver = true;
    return request?.session;
  }
  #takeRequest(agent, id) {
    const key = sessionKey(agent,id),request = this.#requests.get(key);
    this.#requests.delete(key);
    return request;
  }
  #keep(agent, session, line) {
    const key = sessionKey(agent,session);
    if (!this.#sessions.has(key)) this.#sessions.set(key,{lines:[],single:0,size:0});
    const own = this.#sessions.get(key);
    own.lines.push(line);
    if (line.seq < this.first) own.single++;
    else this.#grow(own,this.#sizes.get(line));
    return {session,line};
  }
  // Each session has its own process, and the note names the session.
  #keepEnd(line) {
    const session = line.text.match(/\(session (.+)\)$/)?.[1],key = sessionKey(line.agent,session);
    if (!this.#sessions.has(key)) return [];
    return [this.#keep(line.agent,session,line)];
  }
  #learn(agent, {result}) {
    if (result?.configOptions) this.#know(agent,{options:result.configOptions});
    if (result?.availableCommands) this.#knowCommands(agent,result.availableCommands);
    const {_meta,session,auth} = result?.capabilities ?? {};
    // An older agent host does not run the logins that are a command, so the chat does not offer them.
    const methods = result?.authMethods?.filter(({type}) => type !== 'terminal').map(({methodId}) => methodId);
    if (methods) {
      const offers = result.authMethods.map(({methodId:id,name = id,type,_meta}) => ({id,name,type,terminal:_meta?.['terminal-auth']}));
      this.#know(agent,{login:{methods,offers,keepsSecret:!!auth?._meta?.[SECRET_LOGIN]}});
    }
    if (_meta?.[DELIVERY] || session?._meta?.[DELIVERY]) this.#know(agent,{delivers:true});
    // An older agent host keeps no messages. Codex and Claude Code do not give one back that they have already.
    if (session?._meta?.[OUTBOX]) this.#know(agent,{delivers:true,keeps:true,givesBack:!!session._meta[WITHDRAW]});
    // What a session tells counts more than what stands for all of them.
    this.#knowAudio(agent,result?._meta?.[AUDIO] ?? (session?.prompt?.audio ? true : undefined));
  }
  #knowAudio(agent, audio = this.facts(agent).audio) {
    if (audio !== this.facts(agent).audio) this.#know(agent,{audio});
  }
  // Each start of a session tells all of them again. The pages need only news, and an agent that still loads tells none.
  #knowCommands(agent, commands) {
    const isNew = JSON.stringify(commands) !== JSON.stringify(this.facts(agent).commands);
    if (commands.length && isNew) this.#know(agent,{commands});
  }
  #know(agent, fact) {
    this.#facts.set(agent,{...this.facts(agent),...fact});
  }
}
