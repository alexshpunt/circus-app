// Settings → the page of one installed agent: the version that the chats use, its login and the options that only it has.
const {loginHtml} = require('agents/login-card');
const {loginStepOf} = require('agents/setup-list');
const pickValue = require('settings/pick');

/** agent: one of source.list(). menu(anchor, items, pick): opens a menu. openTools(): goes to Settings → Tools. */
module.exports = function createAgentPage({source,agent:{id,name},icon,menu,openTools,esc}) {
  const box = document.createElement('div');
  const row = (label, control) => `<div class="settings-row"><span>${esc(label)}</span><div>${control}</div></div>`;
  const button = (action, label, title) => `<button type="button" class="minibtn" data-do="${action}" title="${esc(title)}">${label}</button>`;
  const now = () => source.list().find(agent => agent.id === id);
  const valueOf = ({options:chosen},{id,values}) => chosen[id] ?? values[0];
  let shown = '';
  function loginPart({isIn,account,login,loginStep}) {
    if (loginStep) return loginHtml({step:loginStep,after:'open'},{agent:name,...login});
    if (isIn) return row('Logged in as',`<span>${esc(account)}</span>${button('logout','Log out',`Log out of ${name}`)}`);
    return row('Not logged in',button('login','Log in',`Log in to ${name}`) + (login.key ? button('key','Use an API key…',`Log in to ${name} with an API key`) : ''));
  }
  const agentOptions = () => source.options(id);
  function paint() {
    const agent = now(),{version,program} = agent;
    const html = `<h2>${esc(name)}</h2><dl class="settings-facts"><dt>Version</dt><dd>${esc(version)}</dd><dt>Program</dt><dd>${esc(program)}</dd></dl>
      <h3>Login</h3>${loginPart(agent)}<h3>New chats with ${esc(name)}</h3>
      ${agentOptions().map(option => row(option.name,`<button type="button" class="minibtn settings-pick" data-option="${option.id}" title="${esc(option.name)}">${pickValue(esc(valueOf(agent,option)),option.values.map(esc))}</button>`)).join('')}
      <p>An open chat keeps its own values. Which agents work with scripts is in ${button('tools','Tools','Open Settings → Tools')}</p>`;
    if (html === shown) return;
    const {do:action,option} = box.contains(document.activeElement) ? document.activeElement.dataset : {};
    box.innerHTML = shown = html;
    if (action || option) (box.querySelector(action ? `[data-do=${action}]` : `[data-option=${option}]`) ?? box.querySelector('button')).focus({preventScroll:true});
  }
  const acts = {logout:() => source.logout(id),key:() => source.login(id,'key'),tools:openTools,
    login:() => source.login(id,now().login.browser ? 'wait' : 'need')};
  box.onclick = ({target}) => {
    const button = target.closest('button'),{do:action,option:chosen,login} = button?.dataset ?? {};
    if (action) return acts[action]();
    if (login) return source.login(id,loginStepOf(login));
    if (!chosen) return;
    const option = agentOptions().find(option => option.id === chosen);
    menu(button,option.values.map(name => ({name,current:name === valueOf(now(),option)})),({name}) => source.setOption(id,chosen,name));
  };
  box.onsubmit = event => {
    event.preventDefault();
    source.login(id,'send');
  };
  return {id:'agent-'+id,group:'Agents',name,agent:id,box,paint,known:() => true};
};
