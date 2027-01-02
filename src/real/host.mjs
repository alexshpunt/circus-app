// Connects the pages to the agent host of one machine: follows its journal and passes the messages of the chats to
// the agents.
import { createAttachments } from './attachments.mjs';
import { LostConnection,Refusal } from './core.mjs';
import { createFiles } from './files.mjs';
import { isNews,JournalIndex } from './index.mjs';
import { runCommand,transcribe } from './commands-of-core.mjs';
import { createKeeper } from './kept-files.mjs';
import { plain, shown, withHome } from './names.mjs';
import { createCourier } from './project-instructions.mjs';

/** Names the journal. Each start of the host has a new one. */
const JOURNAL_HEADER = 'circus-journal';
/** The first number from which the journal has all lines. An older host keeps all of them and does not send it. */
const FIRST_HEADER = 'circus-journal-first';
/** The host sends it after the last line of the past. */
const CAUGHT_UP = ': caught up';
/** The host notes in the journal that an agent started a chat for its own work, or that the relation of one changed. */
const HELPERS_CHANGED = '_circus/helpers_changed';
/** The user started a terminal, or one of them ended. */
const SHELLS_CHANGED = '_circus/shells_changed';
// A program in such a terminal wants to tell the user something.
const SHELL_NOTIFIED = '_circus/shell_notified';
/** An agent finished the task of its user, or the user gave it the next one. */
const DONE_CHANGED = '_circus/done_changed';
/** Something in the list of projects and chats changed. The note has only the number of the change. */
const LIST_CHANGED = '_circus/list_changed';
/** Something else that Circus Core keeps for all windows changed, such as the clowns. The note names the topic. */
const WORK_CHANGED = '_circus/work_changed';
const RETRY_MS = 100;
const RECONNECT_MS = 1000;
/** The window asks for a server again after a minute, see extensions/window.js. */
const DOWNLOAD_MS = 50000;
const LOOK_MS = 500;

const pause = ms => new Promise(resolve => setTimeout(resolve,ms));

export class AgentHost {
  #core;
  #machine;
  #files;
  #attachments = createAttachments(path => this.#connection.exchange(path));
  #describe;
  #connection;
  #index = new JournalIndex();
  #pages = new Set();
  #agents = [];
  #home = '';
  /** What the pages know about the extensions. */
  #described = [];
  /** The chats that agents started for their own work. */
  #helpers = [];
  #closed = [];
  /** The terminals that the user started, in all chats. Nothing until the host told them. */
  #shells;
  /** The chats whose agents finished the task of their user. An older host does not know them. */
  #done;
  #settings;
  /** The extensions of the last page, with its version. */
  #brought;
  #bringing = Promise.resolve();
  #onInstructions;
  #shared;
  #hasChats = false;
  /** Brings the instructions of projects to another machine. */
  #courier;
  #onProjects;
  #journal;
  #lastSeq = 0;
  /** The pages asked for nothing in this journal yet, so its past is only for the index. */
  #isNewJournal = true;
  #ready;
  /** Resolved when the past of the journal is read and the index knows each session. */
  #past = Promise.withResolvers();
  #isReading = true;
  /** How often another host took the place of the one before. */
  #restarts = 0;
  /** By session, the last message on its way to the host. */
  #sending = new Map();
  // The searches that run: by the page, then by its field.
  #searches = new WeakMap();

  /**
   * core: the way to the host. machine: its name in Circus Core, or undefined for this computer.
   * programs: those of the user, only for this computer. describe: tells what the pages know about the extensions.
   * share: gives the instructions of projects for another machine. onProjects: the list or the instructions changed here.
   */
  constructor({core,machine,programs,describe = async () => [],onInstructions,share,onProjects}) {
    this.#onInstructions = onInstructions;
    this.#onProjects = onProjects;
    this.#courier = machine && createCourier({share:projects => share(machine,projects),
      bring:part => this.#askAgain(() => this.#post('/instructions/brought',part,'PUT'))});
    this.#core = core;
    this.#machine = machine;
    this.#files = createFiles({
      ask:path => this.#askAgain(() => this.#connection.ask(path)),
      read:(...part) => this.#askAgain(() => this.#connection.read(...part)),
      home:() => this.#home,programs,machine,
      run:(folder,argv) => core.exec(machine,folder,argv),
      keep:createKeeper({home:() => this.#home,copy:machine && ((from,to) => core.copy(machine,from,to))})
    });
    this.#describe = describe;
  }

  /** Adds a page: `send` gets the messages for it. Returns what removes the page. */
  async join(send) {
    const isStarted = !!this.#ready;
    const ready = this.#ready ??= this.#start();
    try {
      await ready;
    } catch (error) {
      // The next page can have started another try.
      if (this.#ready === ready) this.#ready = undefined;
      throw error;
    }
    // The user can install, update or remove an extension between two pages.
    if (isStarted) await this.#refreshAgents();
    this.#described = await this.#describe();
    this.#pages.add(send);
    this.#tell(send,this.#introduction());
    return () => this.#pages.delete(send);
  }

  /** Returns the folders of these packages of an extension by their names, as soon as the host downloaded them. */
  async packagesOf(extension, names) {
    for (const end = Date.now() + DOWNLOAD_MS; Date.now() < end; await pause(LOOK_MS)) {
      const told = await this.#askAgain(() => this.#connection.ask('/extensions'));
      const {packages = {}} = told.find(({name}) => name === extension) ?? {};
      const missing = names.filter(name => !packages[name]?.folder),problem = missing.map(name => packages[name]?.problem).find(Boolean);
      if (problem) throw new Error(problem);
      if (!missing.length) return Object.fromEntries(names.map(name => [name,packages[name].folder]));
    }
    throw new Error('Its download takes long. Circus goes on with it.');
  }

  /** Does what a page asks for. `send` answers only this page. */
  async receive(request, send) {
    if (request.op === 'terminal') return this.#attachments.receive(request,answer => this.#tell(send,answer));
    return this.#answer(request,send);
  }
  async #answer({op,agent,session,before,message,settings,file,extensions,version,language,sessions,type,terminal,search,chat,folder,argv,data,by,transcript,entry,request,since,id = message?.id}, send) {
    const reply = answer => this.#tell(send,answer);
    try {
      if (op === 'history') {
        await this.#past.promise;
        reply({op,agent,session,lines:this.#index.history(agent,session),since:this.#index.since(agent,session)});
      } else if (op === 'send') await this.#send(agent,message);
      else if (op === 'page') reply({op:'done',id,result:await this.#page(agent,{session,before})});
      else if (op === 'blocks') reply({op:'done',id,result:await this.#blocks({language,sessions},type)});
      else if (op === 'search') reply({op:'done',id,result:await this.#search(search,send)});
      else if (op === 'closed_chats') reply({op:'done',id,result:await this.#askAgain(() => this.#askForList('/chats/closed'))});
      else if (op === 'output') reply({op:'done',id,result:await this.#askAgain(() => this.#connection.text(`/terminals/${encodeURIComponent(terminal)}/output`))});
      else if (op === 'context') reply({op:'done',id,result:await this.#askAgain(() => this.#connection.ask(`/agents/${agent}/context?session=${encodeURIComponent(session)}`))});
      else if (op === 'prompts' || op === 'prompt_changes') {
        const path = op === 'prompts' ? 'prompts' : 'prompts/changes',query = new URLSearchParams({session,...(since && {since})});
        reply({op:'done',id,result:await this.#askAgain(() => this.#connection.ask(`/agents/${agent}/${path}?${query}`))});
      }
      else if (op === 'chat_in') reply({op:'done',id,result:JSON.parse(await this.#askAgain(() => this.#connection.text(`/terminals/${encodeURIComponent(terminal)}/chat`)))});
      else if (op === 'shell_at') reply({op:'done',id,result:await this.#core.shellAt(terminal,this.#machine)});
      else if (op === 'start_shell') {
        await this.#startShell({id:terminal,chat,folder});
        reply({op:'done',id});
      }
      else if (op === 'installs') reply({op:'done',id,result:await this.#askForInstalls(message.versions)});
      else if (op === 'install') {
        await this.#askAgain(() => this.#post(`/installs/${agent}`,{id:terminal,folder:'~'}));
        await this.#tellShells();
        reply({op:'done',id});
      }
      else if (op === 'end_shell') {
        await this.#endShell(terminal);
        reply({op:'done',id});
      }
      else if (op === 'address') reply({op:'done',id,result:await this.#addressOf(session)});
      else if (op === 'open_sessions') reply({op:'done',id,result:await this.#core.openSessions(agent,this.#machine)});
      else if (op === 'bring') {
        this.#brought = {extensions,version};
        await this.#queueExtensions();
        reply({op:'done',id});
      }
      else if (op === 'entry') {
        await this.#keepEntry({agent,session,...entry});
        reply({op:'done',id});
      }
      else if (op === 'list') {
        const result = await this.#askList(request);
        reply({op:'done',id,result});
        // The choice is one of the settings, but Circus Core tries the model first and stores it itself.
        if (request.path === '/memory/model' && result.status < 400) await this.#tellSettings();
        // The user can also change the list of added agents in its file.
        if (/^\/regist(ered|ry\/)/.test(request.path)) await this.#tellAgents();
      }
      else if (op === 'file') reply({op:'done',id,result:await this.#files(file)});
      else if (op === 'command') reply({op:'done',id,result:await this.#command(argv)});
      // With `by` it is an op of its own: a watcher from before would send the recording to the one of the settings.
      else if (op === 'transcribe' || op === 'transcribe_by') reply({op:'done',id,result:await transcribe(data,by,words => this.#command(words))});
      else if (op === 'keep_transcript') {
        await this.#askAgain(() => this.#post('/transcripts',{agent,session,transcript},'PUT'));
        reply({op:'done',id});
      }
      else if (op === 'give_back') {
        await this.#post(`/helpers/${encodeURIComponent(session)}/give-back`,{});
        reply({op:'done',id});
      }
      else if (op === 'change_settings') {
        await this.#changeSettings(settings);
        reply({op:'done',id,result:this.#settings.settings});
      }
      else throw new Error(`Unknown request ${op}`);
    } catch (error) {
      reply({op:'error',agent,id,message:error.message});
    }
  }

  #introduction() {
    const agents = this.#agents.map(agent => ({...agent,...this.#index.facts(agent.id)}));
    return {op:'ready',agents,news:this.#index.news(),home:this.#home,extensions:this.#described,helpers:this.#helpers,closed:this.#closed,shells:this.#shells,...(this.#done && {done:this.#done}),...this.#settings,...(this.#isReading && {reading:true})};
  }
  #broadcast(message) {
    for (const send of this.#pages) this.#tell(send,message);
  }
  #tell(send, message) {
    send(this.#machine ? {...message,machine:this.#machine} : message);
  }

  async #start() {
    try {
      await this.#connect();
      // The answer also names the folders in the home. The page asks for those of any folder with /files.
      const {home} = await this.#connection.ask('/folders?within=');
      this.#home = plain(home);
    } catch (error) {
      // The next try has a connection of its own.
      this.#connection?.close();
      throw error;
    }
    this.#follow();
  }
  /** Circus Core starts the host when it does not run. */
  async #connect() {
    this.#connection = await this.#core.connect(this.#machine);
    await this.#readAgents();
    await this.#readSettings();
    await this.#readHelpers();
    await this.#readShells();
    await this.#readDone();
    await this.#bringAgain();
    // What changed while the connection was away.
    this.#courier?.forget();
    this.#courier?.update();
    this.#onProjects?.();
  }
  /** What the chats on this machine need from the projects of this computer. */
  async shareProjects(machine, projects) {
    return this.#connection && this.#askAgain(() => this.#post('/instructions/share',{machine,projects}));
  }
  bringProjects() {
    this.#courier.update();
  }
  /** Only a machine with a chat gets the instructions. Looking at its files is not enough. */
  shareInstructions(text) {
    if (this.#shared === text) return;
    this.#shared = text;
    if (this.#hasChats && this.#brought) this.#queueExtensions();
  }
  /** A slow update must not overwrite a later one. The next session waits for the last update. */
  #queueExtensions() {
    this.#bringing = this.#bringing.catch(() => {}).then(() => this.#askAgain(() => this.#bring()));
    const attempt = this.#bringing;
    attempt.catch(() => {
      // Retry at the next session, unless a newer update has already taken its place.
      if (this.#bringing === attempt) this.#hasChats = false;
    });
    return this.#bringing;
  }
  /** The host keeps those of the newest app that is connected. */
  async #bring() {
    const {extensions,version = 0} = this.#brought;
    // An older host would tell the agents the lines without the folder of the package.
    const known = await this.#askForList('/extensions',null) ? extensions : extensions.filter(({packages}) => !packages);
    // Send an empty value too, so a running Pi drops the previous text.
    const shared = this.#hasChats && this.#shared !== undefined
      ? [{name:'circus-shared-instructions',instructions:[this.#shared.trim() ? this.#shared : '']}] : [];
    await this.#post(`/extensions?version=${version}`,[...shared,...known],'PUT');
  }
  /** The host knows only from this connection that the app is open. Meanwhile an older one can have brought its own. */
  async #bringAgain() {
    if (!this.#brought) return;
    try {
      await this.#bring();
    } catch (error) {
      if (error instanceof LostConnection) throw error;
      // The page heard of the refusal when it brought them.
    }
  }
  async #readDone() {
    this.#done = await this.#askForList('/chats/done',null);
  }
  async #readHelpers() {
    // The closed ones first: a helper that closes between the questions must not be in both lists. The window would open it
    // again.
    const closed = await this.#askForList('/helpers/closed'),helpers = await this.#askForList('/helpers');
    [this.#helpers,this.#closed] = [helpers,closed];
  }
  async #askForList(path, unknown = []) {
    try {
      return await this.#connection.ask(path);
    } catch (error) {
      if (error instanceof LostConnection) throw error;
      // An older host does not know the question.
      return unknown;
    }
  }
  async #tellHelpers() {
    await this.#readHelpers();
    // Another agent can start one of an agent that was added a moment ago, and the windows open its chat.
    if (this.#helpers?.some(({agent}) => !this.#agents.some(({id}) => id === agent))) await this.#refreshAgents();
    this.#broadcast(this.#introduction());
  }
  async #readShells() {
    // A host that just started does not know them yet, and tells when it does. The windows keep the last list until then.
    this.#shells = await this.#askForList('/shells') ?? this.#shells;
  }
  async #tellShells() {
    await this.#readShells();
    this.#broadcast(this.#introduction());
  }
  async #startShell(shell) {
    try {
      await this.#askAgain(() => this.#post('/shells',shell));
    } catch (error) {
      if (error.status === 404) throw new Error('This machine needs a newer Circus Core.');
      throw error;
    }
    // The window finds it in the list when the answer comes.
    await this.#tellShells();
  }
  /** The agents that are on the machine and the commands of the others. Nothing from an older host. */
  async #askForInstalls(versions) {
    try {
      return await this.#askAgain(() => this.#connection.ask(`/installs?versions=${!!versions}`));
    } catch (error) {
      if (error.status !== 404) throw error;
    }
  }
  async #endShell(id) {
    try {
      await this.#askAgain(() => this.#connection.text(`/shells/${encodeURIComponent(id)}`,{method:'DELETE'}));
    } catch (error) {
      // It ended by itself in the meantime.
      if (error.status !== 404) throw error;
    }
    await this.#tellShells();
  }
  async #tellDone() {
    await this.#readDone();
    this.#broadcast(this.#introduction());
  }
  /** The host looks for the extensions of its machine with this question. */
  async #readAgents() {
    this.#agents = await this.#connection.ask('/agents');
  }
  async #refreshAgents() {
    try {
      await this.#readAgents();
    } catch (error) {
      // The next connection asks again.
      if (!(error instanceof LostConnection)) throw error;
    }
  }

  async #tellAgents() {
    const before = JSON.stringify(this.#agents);
    await this.#refreshAgents();
    if (JSON.stringify(this.#agents) !== before) this.#broadcast(this.#introduction());
  }

  /**
   * The host takes requests side by side, so a short message can pass a long one. Each message of a session waits until
   * the host has the one before it.
   */
  async #send(agent, message) {
    const session = message.params?.sessionId;
    if (!session) return this.#pass(agent,message,this.#restarts);
    const restarts = this.#restarts,before = this.#sending.get(session) ?? Promise.resolve();
    const passed = before.catch(() => {}).then(() => this.#pass(agent,message,restarts));
    this.#sending.set(session,passed);
    try {
      await passed;
    } finally {
      if (this.#sending.get(session) === passed) this.#sending.delete(session);
    }
  }
  /** The answer comes through the journal, so the journal has to be there first. */
  async #pass(agent, message, restarts) {
    await this.#past.promise;
    if (this.#machine && ['session/new','session/resume','session/fork'].includes(message.method)) {
      if (this.#shared !== undefined) {
        if (!this.#hasChats) {
          this.#hasChats = true;
          if (this.#brought) this.#queueExtensions();
        }
        await this.#bringing;
      }
      await this.#courier.open(message.params?._meta?.['app.circus/project']);
    }
    if (message.method === 'session/prompt') await this.#courier?.settle();
    // The pages know that this message got lost, and the next host does not know its session yet.
    if (restarts !== this.#restarts) return;
    const params = message.params?.cwd ? {...message.params,cwd:shown(withHome(message.params.cwd,this.#home))} : message.params;
    await this.#post(`/agents/${agent}/messages`,{jsonrpc:'2.0',...message,...(params && {params})});
  }
  /** A part of our own history. */
  #page(agent, part) {
    return this.#askAgain(() => this.#post(`/agents/${agent}/history`,part));
  }
  /** The messages with a code block in these sessions. type: with the data of this type that an extension stored there. */
  async #blocks(wanted, type) {
    const found = await this.#askAgain(() => this.#post('/blocks',wanted));
    if (!type) return found;
    const entriesOf = ({agent,session}) => this.#askAgain(() => this.#askForList('/entries?' + new URLSearchParams({agent,session,type})));
    return Promise.all(found.map(async one => ({...one,entries:one.messages.length ? await entriesOf(one) : []})));
  }
  /** Data of an extension in the history of the session. */
  async #keepEntry(entry) {
    try {
      await this.#askAgain(() => this.#post('/entries',entry));
    } catch (error) {
      if (error instanceof Refusal && !error.message) throw new Error('Its Circus Core is too old for this');
      throw error;
    }
  }
  /** The terminal with the agent of the session. */
  async #addressOf(session) {
    try {
      return (await this.#askAgain(() => this.#connection.ask(`/sessions/${encodeURIComponent(session)}/terminal`))).terminal;
    } catch (error) {
      // The host gives a reason for each refusal of its own. An older one does not know the question.
      if (error instanceof Refusal && !error.message) throw new Error('Its Circus Core is too old for this');
      throw error;
    }
  }
  /** The next search from the same field of the page takes the place of this one. */
  async #search({field,...search}, send) {
    const running = this.#searches.get(send) ?? new Map(),own = new AbortController();
    this.#searches.set(send,running);
    running.get(field)?.abort();
    running.set(field,own);
    try {
      return await this.#askAgain(() => this.#connection.ask('/search',{method:'POST',body:search,signal:own.signal}));
    } catch (error) {
      if (error instanceof Refusal && error.status === 404) throw new Error('Its Circus Core is too old for this search');
      throw error;
    } finally {
      if (running.get(field) === own) running.delete(field);
    }
  }
  /** The shared list of projects and chats. The page decides what a refusal means, such as that of an older host. */
  async #askList({method,path,body}) {
    try {
      return {status:200,body:await this.#askAgain(() => this.#connection.ask(path,{method,body}))};
    } catch (error) {
      if (!(error instanceof Refusal)) throw error;
      return {status:error.status,body:{error:error.message}};
    }
  }
  #command(argv) {
    return this.#askAgain(() => runCommand((path,body) => this.#post(path,body),argv,this.#home));
  }
  /** While a host ends, the next one answers. */
  async #askAgain(ask) {
    try {
      return await ask();
    } catch (error) {
      if (!(error instanceof LostConnection)) throw error;
      await pause(RETRY_MS);
      await this.#past.promise;
      return ask();
    }
  }
  #post(path, body, method = 'POST') {
    return this.#connection.ask(path,{method,body});
  }

  /** The settings of the machine, with the prompt that the host uses without one from the user. */
  async #readSettings() {
    this.#settings = await this.#connection.ask('/settings');
    this.#onInstructions?.(this.#settings.settings?.instructions);
  }
  async #changeSettings(settings) {
    // The instructions have a request of their own. The copy in the settings of a window can be from before a change.
    await this.#post('/settings',{...settings,instructions:undefined},'PUT');
    await this.#tellSettings();
  }
  async #tellSettings() {
    await this.#readSettings();
    this.#broadcast(this.#introduction());
  }

  /** The host sends its past lines first. */
  async #follow() {
    for (;;) {
      try {
        await this.#read(await this.#openJournal());
      } catch {
        // The next round tries again.
      }
      this.#connection.close();
      // Without the host each request fails by itself, so nobody waits longer.
      this.#endPast();
      this.#past = Promise.withResolvers();
      await pause(RECONNECT_MS);
      // The notes of the time without a connection can be gone.
      await this.#connect().then(() => this.#tellAll(),() => {});
    }
  }
  #catchUp() {
    const isNew = this.#isNewJournal,isNews = isNew && !this.#isReading;
    this.#isNewJournal = false;
    this.#endPast();
    // The host can tell about them in its past, which the windows do not follow.
    if (isNew) {
      this.#tellShells().catch(() => {});
      this.#tellAll();
    }
    if (isNews) this.#broadcast(this.#introduction());
  }
  #tellAll() {
    this.#broadcast({op:'list_changed'});
    this.#broadcast({op:'work_changed'});
  }
  #endPast() {
    this.#past.resolve();
    if (!this.#isReading) return;
    this.#isReading = false;
    this.#tellSettings().catch(() => this.#broadcast(this.#introduction()));
  }
  async #openJournal() {
    const options = {headers:{'last-event-id':String(this.#lastSeq)}};
    const {headers,body} = await this.#connection.open('/journal?native=false',options);
    const known = this.#journal;
    this.#journal = headers[JOURNAL_HEADER];
    const first = Number(headers[FIRST_HEADER] ?? 1);
    // After a long break the lines that we did not read can be gone.
    const misses = this.#lastSeq > 0 && this.#lastSeq + 1 < first;
    // The first journal, or the same one after a break in the connection.
    if (known === undefined || known === this.#journal && !misses) {
      this.#index.first = first;
      return body;
    }
    // The host before ended, and the new one knows nothing of the sessions. So the chats resume them, also after missing lines.
    body.destroy();
    this.#index.forgetLines();
    this.#lastSeq = 0;
    this.#isNewJournal = true;
    this.#restarts++;
    // The window takes the closed helpers away first, because a chat that resumes is not closed anymore.
    this.#broadcast(this.#introduction());
    this.#broadcast({op:'restarted'});
    return this.#openJournal();
  }
  async #read(body) {
    let rest = '';
    for await (const text of body.setEncoding('utf8')) {
      const lines = (rest + text).split('\n');
      rest = lines.pop();
      for (const line of lines) {
        if (line.startsWith('data:')) this.#take(JSON.parse(line.slice(5)),line.length);
        else if (line === CAUGHT_UP) this.#catchUp();
      }
    }
  }
  #take(line, size) {
    this.#lastSeq = line.seq;
    const before = this.#index.facts(line.agent),lines = this.#index.take(line,size);
    if (this.#isNewJournal) return;
    if (line.direction === 'host' && line.message?.method === HELPERS_CHANGED) return this.#tellHelpers().catch(() => {});
    if (line.direction === 'host' && line.message?.method === SHELLS_CHANGED) return this.#tellShells().catch(() => {});
    if (line.direction === 'host' && line.message?.method === SHELL_NOTIFIED) {
      // What came before this program is no news.
      if (!this.#isReading) this.#broadcast({op:'shell_notified',notice:line.message.params});
      return;
    }
    if (line.direction === 'host' && line.message?.method === DONE_CHANGED) return this.#tellDone().catch(() => {});
    if (line.direction === 'host' && line.message?.method === LIST_CHANGED) {
      this.#onProjects?.();
      return this.#broadcast({op:'list_changed'});
    }
    if (line.direction === 'host' && line.message?.method === WORK_CHANGED) {
      const topic = line.message.params?.topic;
      // The settings have a copy of the instructions for all projects, and the other machines get them from here.
      if (topic === 'instructions') this.#tellSettings().catch(() => {});
      // A note without a topic means all of them.
      if (!topic || topic === 'instructions') this.#onProjects?.();
      return this.#broadcast({op:'work_changed',topic});
    }
    const learned = this.#index.facts(line.agent) !== before;
    if (learned) this.#broadcast(this.#introduction());
    for (const {session,line:each} of lines) this.#broadcast({op:'line',agent:line.agent,session,line:each});
    // A page waits for the answer to its request, also when the answer names no session.
    const answer = line.direction === 'from_agent' && line.message && !line.message.method;
    if (!lines.length && isNews(line)) this.#broadcast({op:'news',agent:line.agent,message:line.message,time:line.time});
    if (!lines.length && answer) this.#broadcast({op:'line',agent:line.agent,line});
    // The host chooses a model for the lines when an agent tells its models for the first time.
    if (learned) this.#tellSettings().catch(() => {});
  }
}
