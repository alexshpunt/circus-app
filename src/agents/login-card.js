// The card of an agent that has no login. It stands where the failure of the agent would be and looks like it.
const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const WAITS = {
  send:'Your message waits and goes out after the login.',
  'go-on':'Your message waits. The agent goes on with it after the login.',
  open:'The chat goes on after the login.',
  // The page of the agent in the settings.
  page:''
};
const waits = after => ['send','go-on'].includes(after);
const button = (action, label, title, offer) => `<button type="button" class="minibtn" data-login="${action}"${offer ? ` data-offer="${esc(offer)}"` : ''} title="${esc(title)}">${label}</button>`;
const card = (role, title, text, actions) =>
  `<div class="launch-error login-card" role="${role}"><strong>${title}</strong>${text.filter(Boolean).map(line => `<span>${line}</span>`).join('')}${actions}</div>`;

// An agent that the user added: {agent, offers, command, hint, machine}, see addedWays in real/login-ways. hint: what the agent tells itself.
function addedHtml({step,after,reason}, {agent,offers,command,hint,machine}) {
  const again = button('again','Try again','Go on after a login outside of Circus');
  const logins = offers.map(({id,name}) => button('begin',offers.length > 1 ? esc(name) : 'Log in',name,id)).join('');
  const isFailed = step === 'failed',place = machine ? `on ${esc(machine)}` : 'in a terminal';
  const how = command ? `Run <code>${esc(command)}</code> ${place}.` : !offers.length && !hint && `Log in with the program of the agent ${place}.`;
  return card('alert',isFailed ? 'The login did not work' : `${esc(agent)} needs a login`,
    [isFailed ? esc(reason) : esc(hint),!offers.length && how,!offers.length && 'An API key goes into its variables: <b>Edit…</b> in Settings, All agents.',offers.length && !isFailed ? WAITS[after] : waits(after) && 'Your message waits here.'],
    `<div>${again}${logins}</div>`);
}

// login: the step and what waits, see real/login-needed. The rest is what real/login tells about the agent.
function loginHtml(login, view) {
  const {step,after,reason} = login,{agent,browser,key,providers,command,then,machine} = view;
  const name = esc(agent),cancel = button('cancel','Cancel','Stop this login'),actions = buttons => `<div>${buttons}</div>`;
  if (step === 'wait') return card('status','Waits for the login in your browser',[`The page of ${name} is open. Come back when you are done.`],actions(cancel));
  if (step === 'send') return card('status',`${name} checks the API key`,[WAITS[after]],actions(cancel));
  if (step === 'key') return card('group',`API key for ${name}`,['Circus gives it to the agent and does not keep it.'],
    `<form data-login-key><input type="password" name="key" placeholder="sk-…" aria-label="API key" autocomplete="off" spellcheck="false" autofocus><div>${cancel}<button class="minibtn" title="Log in with this key">${after === 'send' ? 'Save and send' : after === 'page' ? 'Log in' : 'Save and go on'}</button></div></form>`);
  if (view.added) return addedHtml(login,view);
  // The main button is the last one.
  const withKey = key ? button('enter-key','Use an API key…',`Log in to ${agent} with an API key`) : '';
  const ways = withKey + (browser ? button('begin','Log in',`Open the login of ${agent} in your browser`) : '')
    + (providers ? button('providers','Log in',`Show the providers of ${agent} in the settings`) : '');
  if (step === 'failed') return card('alert','The login did not work',[esc(reason),waits(after) ? 'Your message is still here.' : ''],
    actions(browser ? withKey + button('begin','Try again','Open the login again')
      : key ? button('enter-key','Try again','Enter the API key again') : button('again','Try again','Try without a new login')));
  const title = `${name} needs a login`;
  if (ways) return card('alert',title,[WAITS[after]],actions(ways));
  const place = machine ? `On ${esc(machine)}, open a terminal` : 'Open a terminal';
  const how = command ? `${place}, run <code>${esc(command)}</code>${then ? ` and enter <code>${esc(then)}</code>` : ''}. Then try again.` : 'Log in with the program of the agent in a terminal. Then try again.';
  return card('alert',title,[how,waits(after) ? 'Your message waits here.' : ''],actions(button('again','Try again','Go on after the login')));
}
module.exports = {loginHtml};
