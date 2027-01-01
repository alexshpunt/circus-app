// Settings → the page of one installed agent: the version that the chats use, its login and the options that only it has.
const {loginHtml} = require('agents/login-card');
const {loginStepOf} = require('agents/setup-list');
const pickValue = require('settings/pick');
const createProviders = require('settings/providers');

/**
 * agent: one of source.list(). menu(anchor, items, pick): opens a menu. openTools(): goes to Settings → Tools.
 * working(id): the names of the chats whose agent works now.
 */
module.exports = function createAgentPage({source,agent:{id,name},menu,openTools,working,toast,esc,settingsStep}) {
  const box = document.createElement('div'),own = `As in ${name}`;
  box.className = 'settings-agent-page';
  // An agent with many providers has their list in place of one login. The list keeps its own state between two paints.
  const providers = source.providers?.(id) && createProviders({source,agent:{id,name},working:() => working(id),esc,settingsStep});
  const head = document.createElement('div'),tail = document.createElement('div');
  head.className = tail.className = 'settings-agent-part';
  box.append(head,...providers ? [providers.box] : [],tail);
  const row = (label, control, note = '', more = '') => `<div class="settings-row"><span class="settings-what">${label}${note && `<small>${note}</small>`}</span><div>${control}</div>${more && `<div class="settings-more">${more}</div>`}</div>`;
  const card = (...rows) => `<div class="settings-card">${rows.join('')}</div>`;
  const block = html => `<div class="settings-block">${html}</div>`;
  const group = (title, body, foot = '') => `<div class="settings-head"><h3>${title}</h3></div>${body}${foot && `<p class="settings-foot">${foot}</p>`}`;
  const button = (action, label, title) => `<button type="button" class="minibtn" data-do="${action}" title="${esc(title)}">${label}</button>`;
  const now = () => source.list().find(agent => agent.id === id);
  const agentOptions = () => source.options(id);
  const nameOf = ({options:chosen}, {id,values}) => id in chosen ? values.find(({value}) => value === chosen[id])?.name ?? String(chosen[id]) : own;
  let shown = '',asks = false;
  const terminal = ({command,then}) => `run <code>${esc(command)}</code> in a terminal${then ? ` and enter <code>${esc(then)}</code>` : ''}`;
  function loginButtons({browser,key}) {
    return (key ? button('key','Use an API key…',`Log in to ${name} with an API key`) : '') + (browser ? button('login','Log in',`Log in to ${name}`) : '');
  }
  function logoutCard() {
    const chats = working(id),count = chats.length === 1 ? '1 chat works' : `${chats.length} chats work`;
    const names = chats.slice(0,3).map(name => `“${esc(name)}”`).join(', ') + (chats.length > 3 ? ` and ${chats.length - 3} more` : '');
    return `<div class="launch-error login-card" role="alertdialog" aria-label="Log out of ${esc(name)}"><strong>${count} with ${esc(name)} now</strong>
      <span>${names}. After the logout ${chats.length === 1 ? 'it stops' : 'they stop'} at the next step and ${chats.length === 1 ? 'asks' : 'ask'} for a login.</span>
      <div>${button('stay','Cancel','Stay logged in')}${button('leave','Log out',`Log out of ${name}`)}</div></div>`;
  }
  /** The rows of the card of the one account of this agent. */
  function loginPart(agent) {
    const {isIn,loginAccount,login,loginStep,loginReason,loginProblem,isLoginAsked,loginSilence} = agent;
    const problem = loginProblem ? block(`<p class="settings-error" role="alert">The logout did not work: ${esc(loginProblem)}</p>`) : '';
    if (loginStep) return row('Not logged in','','',loginHtml({step:loginStep,after:'page',reason:loginReason},{agent:name,...login}));
    if (isIn) return row('Logged in',asks ? '' : button('logout','Log out',`Log out of ${name}`),esc(loginAccount ?? ''),asks ? logoutCard() : '') + problem;
    if (isIn === false) return row('Not logged in',loginButtons(login));
    if (isLoginAsked) return block(`<p>Circus asks ${esc(name)} for its login…</p>`);
    if (loginSilence) return block(silence('for its login',loginSilence));
    const ways = loginButtons(login);
    return block(`<p>${esc(name)} does not tell Circus if it has a login. To change it, ${terminal(login)}.</p>`) + (ways && row('Login',ways));
  }
  const silence = (what, reason) => `<p class="settings-error" role="alert">${esc(name)} did not answer when Circus asked ${what}: ${esc(reason)} ${
    button('again','Try again',`Ask ${name} again`)}</p>`;
  function withoutOptions({isIn}) {
    const {step,reason} = source.optionsAsked(id);
    if (!source.canKeepOptions()) return block('<p>This needs a newer Circus Core.</p>');
    if (step === 'failed') return block(silence('for its options',reason));
    if (step === 'answered') return '';
    return block(`<p>${isIn === false ? `${esc(name)} tells its options after the login.` : `Circus asks ${esc(name)} for its options…`}</p>`);
  }
  function optionsPart(agent) {
    const options = agentOptions();
    const rows = options.map(option => row(esc(option.name),`<button type="button" class="minibtn settings-pick" data-option="${esc(option.id)}" title="${esc(option.name)}">${
      pickValue(esc(nameOf(agent,option)),[own,...option.values.map(({name}) => name)].map(esc))}</button>`));
    const scripts = row('Scripts',button('tools','Tools…','Open Settings → Tools'),'Which agents work with scripts');
    const foot = options.length ? `${esc(own)}: Circus changes nothing, and the settings of ${esc(name)} count. An open chat keeps its own values.${
      agent.writesOptions ? ` ${esc(name)} writes a choice into its own settings, so it also counts outside of Circus, and “${esc(own)}” does not take it back.` : ''}` : '';
    return group('New chats',card(...options.length ? rows : [withoutOptions(agent)],scripts),foot);
  }
  function factsPart({version,chatVersion,program}) {
    const facts = [['Version',chatVersion ?? version],['Program',chatVersion && version && version !== chatVersion ? `${program} (${version}). The chats do not use it: their adapter has the version above.` : program]];
    return group('Installed',card(...facts.filter(([,text]) => text).map(([label,text]) => row(label,`<span class="settings-note">${esc(text)}</span>`))));
  }
  function paint() {
    const agent = now();
    // The agents that work can end while the question is open.
    if (asks && !(agent.isIn && working(id).length)) asks = false;
    // An older Circus Core does not know the providers, and the page has the one login.
    const isList = !!providers && source.providers(id).state !== 'old';
    if (providers) providers.box.hidden = !isList;
    const top = `<h2>${esc(name)}</h2><p>${isList ? `${esc(name)} works with the models of the providers that you log in to.` : `One login of ${esc(name)} serves all its chats.`}</p>${
      isList ? '' : group('Account',card(loginPart(agent)))}`;
    const rest = optionsPart(agent) + factsPart(agent);
    if (isList) providers.paint();
    const html = top + rest;
    if (html === shown) return;
    const active = (head.contains(document.activeElement) || tail.contains(document.activeElement)) && document.activeElement,{do:action,option,login} = active?.dataset ?? {};
    const typed = active && active.matches('input') ? active.value : undefined;
    head.innerHTML = top;
    tail.innerHTML = rest;
    shown = html;
    if (!active) return;
    const next = box.querySelector('input') ?? (option ? box.querySelector(`[data-option="${CSS.escape(option)}"]`) : action ? box.querySelector(`[data-do=${action}]`) : login && box.querySelector(`[data-login=${login}]`))
      // The main button is the last one of a card. The question before a logout begins at Cancel.
      ?? box.querySelector('.login-card:not([role=alertdialog]) button:last-of-type,.login-card[role=alertdialog] button,[data-do=login]')
      ?? box.querySelector('[data-do],button');
    if (typed && next.matches('input')) next.value = typed;
    next.focus({preventScroll:true});
  }
  const acts = {
    login:() => source.login(id,'wait'),key:() => source.login(id,'key'),tools:openTools,again:() => source.open(id),
    logout() {
      if (!working(id).length) return source.logout(id);
      asks = true;
      paint();
    },
    stay() {
      asks = false;
      paint();
    },
    leave() {
      asks = false;
      source.logout(id);
    }
  };
  function choose(button, option) {
    const current = nameOf(now(),option);
    menu(button,[{name:own},...option.values].map(({name,value}) => ({name,value,current:name === current})),({value}) =>
      Promise.resolve(source.setOption(id,option.id,value)).catch(error => toast(`The settings were not saved: ${error.message}`)));
  }
  box.onclick = ({target}) => {
    const button = target.closest('button'),{do:action,option,login} = button?.dataset ?? {};
    if (action) return acts[action]();
    if (login) return source.login(id,loginStepOf(login));
    if (option) choose(button,agentOptions().find(({id}) => id === option));
  };
  // Esc leaves what unfolded, as its Cancel does.
  box.onkeydown = event => {
    if (event.key !== 'Escape' || !(asks || now().loginStep)) return;
    event.stopPropagation();
    if (asks) acts.stay();
    else source.login(id);
    box.querySelector('[data-do=logout],[data-do=login]')?.focus({preventScroll:true});
  };
  box.onsubmit = event => {
    event.preventDefault();
    source.login(id,'send',event.target.elements.key.value.trim());
  };
  return {id:'agent-'+id,group:'Agents',name,agent:id,box,paint,known:() => true,shown:() => source.open?.(id)};
};
