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
/**
 * The logins of an agent that the user added. Circus does not know them, so the card shows what the agent offers, in its own words.
 * An API key is a variable of the agent in the settings. offers: [{id, name, type, terminal}] from the facts of real/index.
 */
function addedWays({offers = []} = {}, isFar) {
  const isPage = ({id,name,type,terminal}) => type === 'agent' && !terminal && id !== 'none' && !/api.?key/i.test(id + name);
  const {command,args = []} = offers.find(({terminal}) => terminal?.command)?.terminal ?? {};
  return {offers:isFar ? [] : offers.filter(isPage).map(({id,name}) => ({id,name})),command:command && [command,...args].join(' ')};
}
/** What the agent tells about its login besides that it needs one. */
const hintOf = reason => String(reason ?? '').replace(/^authentication (is )?required[\s.:]*/i,'').trim();
/** What auth/login takes. */
const browserLogin = methodId => ({methodId});
const keyLogin = (methodId, key) => ({methodId,_meta:{'api-key':{apiKey:key}}});
const hasProviders = id => !!LOGINS[id]?.providers;
/** Whether the agent tells its login at all. The others have only a command. */
const tellsLogin = id => !!LOGINS[id]?.browser;
const REQUEST_CANCELLED = -32800;
module.exports = {waysOf,addedWays,hintOf,commandOf,browserLogin,keyLogin,tellsLogin,hasProviders,REQUEST_CANCELLED};
