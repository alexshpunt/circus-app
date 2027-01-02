// The login of an agent. A turn that found no login keeps what waits for it in turn.login, and the card of the chat shows it,
// see agents/login-card. After the login the chat goes on by itself, one time.
const {waysOf,addedWays,hintOf,commandOf,browserLogin,keyLogin,REQUEST_CANCELLED} = require('real/login-ways');

/**
 * goOn(after, turn, needsStart): goes on with what waits, see turn.login, if needed with a new process of the agent. agent(): {id, name, login} of the chat, with the facts of real/index.
 * link(): the connection to its host. machine(): the machine of the agent, or nothing for this computer.
 * openProviders(id): shows the providers of the agent in the settings.
 * hasSession(): the agent keeps the chat.
 */
function createLogin({conversation,link,agent,machine,changed,goOn,hasSession,openProviders}) {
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
  const ways = () => waysOf(agent()?.id,agent()?.login,!!machine());
  const isAdded = () => !!agent()?.registered;
  /** What the card shows besides the step. */
  function view() {
    if (isAdded()) return {agent:agent().name,added:true,...addedWays(agent().login,!!machine()),hint:hintOf(waiting()?.reason),machine:machine()};
    const {browser,key,providers} = ways();
    // No state: a chat with this card knows its agent.
    return {agent:agent()?.name ?? 'The agent',browser:!!browser,key:!!key,providers:!!providers,...commandOf(agent()?.id),machine:machine()};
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
      // An added agent can know its login only in the processes that start after it.
      if (running === own) proceed(isAdded());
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
    // An agent also says "authenticated" with a login that does not work any more, so only a change counts. For an agent
    // with many providers, Circus Core says it after a login in the settings, and a running process did not see that one.
    const {providers} = ways();
    if (state === 'authenticated' && (before === 'unauthenticated' || providers)) proceed(providers);
  }
  return {
    view,heard,
    /** Without a session nobody has the message of a new chat, so the window keeps it for its next start, see waits in review.js. */
    keepDraft(saved, user) {draft = {saved,user}},
    draft() {
      // A message on its way is not at the agent either, because the agent has no session yet.
      const text = !hasSession() && (waiting()?.user ?? conversation.unsent().map(({value}) => value).join('\n\n'));
      if (!text || !draft) return;
      // The user can write more meanwhile, and then the message has both texts.
      const saved = text === draft.user ? draft.saved : {attached:[],refs:[],text,start:text.length,end:text.length};
      return {...saved,waits:{text}};
    },
    /** watchNews: see real/link. */
    watch:watchNews => watchNews('auth/status_update',news => {
      if (news.agent === agent()?.id && news.machine === machine()) heard(news.params.state);
    }),
    /** The steps of the card: begin, for an added agent with one of its offers, providers, enter-key, send-key with the key, cancel and again. */
    act(action, key, offer) {
      if (!waiting()) return;
      if (action === 'begin') return logIn(browserLogin(offer ?? ways().browser),'wait');
      if (action === 'enter-key') return show('key');
      if (action === 'providers') return openProviders(agent().id);
      if (action === 'send-key') return key && logIn(keyLogin(ways().key,key),'send');
      if (action === 'again') return proceed(true);
      const own = running;
      running = undefined;
      if (own) link().notify(agent().id,'$/cancel_request',{requestId:own.id});
      show('need');
    }
  };
}
module.exports = {createLogin};
