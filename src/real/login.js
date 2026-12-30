// The login of an agent. A turn that found no login keeps what waits for it in turn.login, and the card of the chat shows it,
// see agents/login-card. After the login the chat goes on by itself, one time.
const REQUEST_CANCELLED = -32800;
// browser: the login that opens a page in the browser of this computer. key: the one with a key of the user. command: the way
// in a terminal. Other logins of these agents need a code or a terminal, so the chat does not offer them.
const LOGINS = {
  codex:{browser:'chat-gpt',key:'api-key',command:'codex login'},
  claude:{browser:'claude-ai-login',command:'claude auth login'},
  pi:{command:'pi',then:'/login'},
  opencode:{command:'opencode auth login'}
};

/**
 * goOn(after, turn, needsStart): goes on with what waits, see turn.login, if needed with a new process of the agent. agent(): {id, name, login} of the chat, with the facts of real/index.
 * link(): the connection to its host. machine(): the machine of the agent, or nothing for this computer.
 * hasSession(): the agent keeps the chat.
 */
function createLogin({conversation,link,agent,machine,changed,goOn,hasSession}) {
  // going: the turn that goes on already. The user can press twice.
  let running,known,draft,going;
  const waiting = () => {
    const turn = conversation.turns.at(-1);
    return turn?.fault === 'login' && !turn.retries ? turn : undefined;
  };
  function show(step, reason) {
    const turn = waiting();
    if (!turn) return;
    turn.login = {after:turn.login.after,step,...(reason && {reason})};
    changed();
  }
  function ways() {
    const {id,login} = agent() ?? {},own = LOGINS[id] ?? {},offered = login?.methods ?? [];
    return {
      // The page of the login opens on the machine of the agent.
      browser:!machine() && offered.includes(own.browser) && own.browser,
      // An older agent host would write the key into its journal.
      key:!!login?.keepsSecret && offered.includes(own.key) && own.key
    };
  }
  /** What the card shows besides the step. */
  function view() {
    const {browser,key} = ways(),{command,then} = LOGINS[agent()?.id] ?? {};
    return {agent:agent()?.name ?? 'The agent',browser:!!browser,key:!!key,command,then,machine:machine()};
  }
  // needsStart: the process of the agent did not see the login.
  async function proceed(needsStart = false) {
    const turn = waiting();
    if (!turn || turn === going) return;
    going = turn;
    running = undefined;
    const {after} = turn.login;
    show('need');
    try {await goOn(after,turn,needsStart)}
    catch (error) {show('failed',error.message)}
    finally {if (going === turn) going = undefined}
  }
  async function logIn(params, step) {
    // The user can cancel and begin again before the first answer comes.
    const own = running = {id:crypto.randomUUID()};
    show(step);
    try {
      await link().request(agent().id,'auth/login',params,own.id);
      if (running === own) proceed();
    } catch (error) {
      if (running !== own) return;
      running = undefined;
      if (error.code === REQUEST_CANCELLED) show('need');
      else show('failed',error.message);
    }
  }
  /** Tells the chat whether the agent has a login. The user can log in elsewhere, such as in a terminal or in another chat. */
  function heard(state) {
    const before = known;
    known = state;
    // An agent also says "authenticated" with a login that does not work any more, so only a change counts.
    if (before === 'unauthenticated' && state === 'authenticated') proceed();
  }
  return {
    view,heard,
    /** Without a session nobody has the message of a new chat, so its draft comes back after a reload. */
    keepDraft(saved) {draft = saved},
    draft:() => waiting() && !hasSession() ? draft : undefined,
    /** watchNews: see real/link. */
    watch:watchNews => watchNews('auth/status_update',news => {
      if (news.agent === agent()?.id && news.machine === machine()) heard(news.params.state);
    }),
    /** The steps of the card: begin, enter-key, send-key with the key, cancel and again. */
    act(action, key) {
      if (!waiting()) return;
      if (action === 'begin') return logIn({methodId:ways().browser},'wait');
      if (action === 'enter-key') return show('key');
      if (action === 'send-key') return key && logIn({methodId:ways().key,_meta:{'api-key':{apiKey:key}}},'send');
      if (action === 'again') return proceed(true);
      const own = running;
      running = undefined;
      if (own) link().notify(agent().id,'$/cancel_request',{requestId:own.id});
      show('need');
    }
  };
}
module.exports = {createLogin};
