// Sorts the journal of the agent host by session, so that a page gets only what a chat needs.
const DELIVERY = 'app.circus/delivery';
const AUDIO = 'app.circus/audio';

const sessionKey = (agent, session) => agent + '\n' + session;

export class JournalIndex {
  #sessions = new Map();
  #requests = new Map();
  #facts = new Map();

  /** What the last session of an agent told about its options and commands, how it takes messages during work and whether it hears recordings. */
  facts(agent) {
    return this.#facts.get(agent) ?? {options:[],commands:[],delivers:false,audio:false};
  }
  history(agent, session) {
    return this.#sessions.get(sessionKey(agent,session)) ?? [];
  }

  /** The facts stay: they describe the agents, not a host. */
  forgetLines() {
    this.#sessions.clear();
    this.#requests.clear();
  }

  /** Keeps a line and returns the lines that a chat can now get, each with its session. */
  take(line) {
    const {agent,message,text} = line;
    if (/^(Exited|Lost the connection)/.test(text)) return this.#keepEnd(line);
    if (!message) return [];
    const opening = message.method === undefined && this.#takeRequest(agent,message.id);
    const session = opening ? opening.session ?? message.result?.sessionId : message.params?.sessionId;
    if (message.method === undefined) this.#learn(agent,message);
    else if (message.id !== undefined) this.#requests.set(sessionKey(agent,message.id),{session,line});
    const update = message.params?.update;
    if (update?.sessionUpdate === 'config_option_update') this.#know(agent,{options:update.configOptions});
    if (update?.sessionUpdate === 'session_info_update') this.#knowAudio(agent,update._meta?.[AUDIO]);
    if (update?.sessionUpdate === 'available_commands_update') this.#knowCommands(agent,update.availableCommands);
    if (!session) return [];
    // Only the answer names a new session. Its request belongs to the session too.
    const lines = opening && !opening.session ? [opening.line,line] : [line];
    const kept = lines.map(line => this.#keep(agent,session,line));
    if (opening && opening.line.message.params?.replayFrom && !message.error) this.#forgetBefore(agent,session,opening.line);
    return kept;
  }

  // The agent told the whole conversation again, so a chat would read the lines before it only to drop them.
  #forgetBefore(agent, session, line) {
    const lines = this.#sessions.get(sessionKey(agent,session));
    lines.splice(0,Math.max(0,lines.lastIndexOf(line)));
  }

  #takeRequest(agent, id) {
    const key = sessionKey(agent,id),request = this.#requests.get(key);
    this.#requests.delete(key);
    return request;
  }
  #keep(agent, session, line) {
    const key = sessionKey(agent,session);
    if (!this.#sessions.has(key)) this.#sessions.set(key,[]);
    this.#sessions.get(key).push(line);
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
    const {_meta,session} = result?.capabilities ?? {};
    if (_meta?.[DELIVERY] || session?._meta?.[DELIVERY]) this.#know(agent,{delivers:true});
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
