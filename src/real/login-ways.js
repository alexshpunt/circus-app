// The ways into an agent that Circus offers, in a chat and on the page of the agent.
// browser: the login that opens a page in the browser of this computer. key: the one with a key of the user. command: the way
// in a terminal. Other logins of these agents need a code or a terminal, so Circus only names the command.
const LOGINS = {
  codex:{browser:'chat-gpt',key:'api-key',command:'codex login'},
  claude:{browser:'claude-ai-login',command:'claude auth login'},
  // providers: the agent has many, and their logins are on its page in the settings, see real/agent-providers.
  pi:{command:'pi',then:'/login',providers:true},
  opencode:{command:'opencode auth login',providers:true}
};
/** The IDs of the logins that work now. login: {methods, keepsSecret} from the facts of real/index. isFar: the agent is on another machine. */
function waysOf(id, login, isFar) {
  const own = LOGINS[id] ?? {},offered = login?.methods ?? [];
  return {
    // The page of the login opens on the machine of the agent.
    browser:!isFar && offered.includes(own.browser) && own.browser,
    // An older agent host would write the key into its journal.
    key:!!login?.keepsSecret && offered.includes(own.key) && own.key,
    // The settings have the agents of this computer only.
    providers:!isFar && !!own.providers
  };
}
const commandOf = id => {
  const {command,then} = LOGINS[id] ?? {};
  return {command,then};
};
/** What auth/login takes. */
const browserLogin = methodId => ({methodId});
const keyLogin = (methodId, key) => ({methodId,_meta:{'api-key':{apiKey:key}}});
const hasProviders = id => !!LOGINS[id]?.providers;
/** Whether the agent tells its login at all. The others have only a command. */
const tellsLogin = id => !!LOGINS[id]?.browser;
const REQUEST_CANCELLED = -32800;
module.exports = {waysOf,commandOf,browserLogin,keyLogin,tellsLogin,hasProviders,REQUEST_CANCELLED};
