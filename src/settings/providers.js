// The providers of an agent that has many, on its page in the settings: which have a login, and the way to one more.
const {fits} = require('find-text');
const {open} = require('links/index');
const findIcon = require('find-icons').providers;
const HOW = {subscription:'Subscription',key:'API key',config:'Key in its own settings file'};
// A login of the user comes before what stands in a file or in the environment.
const ORDER = ['subscription','key','env','config'];
const howOf = ({kind,name}) => kind === 'env' ? `Environment variable ${name}` : HOW[kind];

/**
 * source: {providers(id), providerRead(id), providerLogin(id, provider, way), providerAnswer(id, value), providerCancel(id),
 * providerLogout(id, provider)}. providers(id): {state, list, reason, problem, flow}, see real/agent-providers.js.
 * working(): the names of the chats whose agent works now. See settings/agent-page.js for the rest.
 */
module.exports = function createProviders({source,agent:{id,name},working,esc,settingsStep}) {
  const box = document.createElement('div');
  box.className = 'settings-providers';
  box.innerHTML = '<div class="providers-view"></div>';
  const view = box.firstChild;
  // screen: '' for the list of connected ones, 'add' for all others. asks: the provider whose logout waits for a yes.
  let screen = '',search = '',asks = '',shown,finish,was,held = false;
  const button = (data, label, title, main) => `<button type="${data.type ?? 'button'}" class="${main ? 'mainbtn' : 'minibtn'}" ${Object.entries(data).filter(([key]) => key !== 'type').map(([key,value]) => `data-${key}="${esc(value)}"`).join(' ')} title="${esc(title)}">${label}</button>`;
  const row = (provider, note, actions, more = '') => `<li class="settings-line" data-row="${esc(provider.id)}"><span class="settings-what provider-who"><b class="provider-name">${esc(provider.name)}</b>${note && `<small>${esc(note)}</small>`}</span><div>${actions}</div>${more && `<div class="settings-more">${more}</div>`}</li>`;
  const card = (role, title, lines, actions, body = '') => `<div class="launch-error login-card" role="${role}">${title && `<strong>${title}</strong>`}${lines.filter(Boolean).map(line => `<span>${line}</span>`).join('')}${body}${actions ? `<div>${actions}</div>` : ''}</div>`;
  const cancel = button({flow:'cancel'},'Cancel','Stop this login (Esc)');

  const head = (add = '') => `<div class="settings-head"><h3>Providers</h3>${add}</div>`;
  function connected({list,state,reason,problem}) {
    if (state === 'asks' && !list.length) return `${head()}<p>Circus asks ${esc(name)} for its providers…</p>`;
    if (state === 'failed') return `${head()}<p class="settings-error" role="alert">${esc(name)} did not answer when Circus asked for its providers: ${esc(reason)} ${button({flow:'again'},'Try again',`Ask ${name} again`)}</p>`;
    const here = list.filter(({connection}) => connection).sort((a, b) => ORDER.indexOf(a.connection.kind) - ORDER.indexOf(b.connection.kind));
    const question = provider => {
      const chats = working();
      return card('alertdialog',`${chats.length === 1 ? '1 chat works' : `${chats.length} chats work`} with ${esc(name)} now`,
        [`${chats.slice(0,3).map(chat => `“${esc(chat)}”`).join(', ')}. A chat with a model of ${esc(provider.name)} stops at the next step and asks for a login.`],
        button({flow:'stay'},'Cancel','Stay logged in') + button({flow:'leave'},'Log out',`Log out of ${provider.name}`));
    };
    const rows = here.map(provider => {
      const {kind} = provider.connection,isOwn = kind === 'subscription' || kind === 'key',isAsked = asks === provider.id;
      return row(provider,howOf(provider.connection),isOwn && !isAsked ? button({out:provider.id},'Log out',`Log out of ${provider.name}`) : '',isAsked ? question(provider) : '');
    });
    return `${head(button({screen:'add'},'Add a provider…',`Log in to one more provider of ${name}`))}${problem ? `<p class="settings-error" role="alert">The logout did not work: ${esc(problem)}</p>` : ''}
      ${rows.length ? `<ul class="providers-list">${rows.join('')}</ul>` : `<p>No provider has a login yet, so ${esc(name)} has no model to work with.</p>`}`;
  }
  function matches({list,flow}) {
    const free = list.filter(provider => !provider.connection && (provider.id === flow?.provider || fits(provider.name,search.toLowerCase().split(/\s+/).filter(Boolean))));
    // A login with a plan comes first: most users come for it.
    free.sort((a, b) => b.ways.includes('browser') - a.ways.includes('browser'));
    return free.length ? free.map(provider => flow?.provider === provider.id ? row(provider,'','',login({list,flow})) : row(provider,'',
      (provider.ways.includes('key') ? button({provider:provider.id,way:'key'},'Use an API key…',`Log in to ${provider.name} with an API key`) : '') +
      (provider.ways.includes('browser') ? button({provider:provider.id,way:'browser'},'Log in',`Log in to ${provider.name} in your browser`) : ''))).join('')
      : '<li class="provider-none">No provider has this name.</li>';
  }
  const add = data => `<p>Log in to one more provider of ${esc(name)}. ${esc(name)} keeps the login, and Circus does not.</p><label class="find-field">${findIcon}<input type="text" data-search value="${esc(search)}" placeholder="Search providers…" aria-label="Search providers" spellcheck="false" autocomplete="off"></label>
    <ul class="providers-list">${matches(data)}</ul>`;
  function login({list,flow:{provider,way,question}}) {
    const who = esc(list.find(({id}) => id === provider).name);
    const field = (attributes, action) => `<form data-answer><input name="value" ${attributes} autocomplete="off" spellcheck="false"><div>${cancel}<button class="minibtn" title="${action}">${action}</button></div></form>`;
    const {type,message,options,placeholder,userCode,isPasted,isOptional,reason} = question;
    if (type === 'secret') return card('group','',[`Circus gives it to ${esc(name)} and does not keep it.`],'',
      field('type="password" placeholder="sk-…" aria-label="API key" required','Log in'));
    if (type === 'text') return card('group','',[esc(message)],'',
      field(`type="text" placeholder="${esc(placeholder ?? '')}" aria-label="${esc(message)}"${isOptional ? '' : ' required'}`,'Continue'));
    if (type === 'select') return card('group','',[esc(message)],cancel + options.map(({id,label}) => button({choice:id},esc(label),label)).join(''));
    if (type === 'code') return card('status',`Enter this code on the page of ${who}`,[],
      cancel + button({copy:userCode},'Copy code','Copy the code') + button({open:'page'},'Open the page','Open the page in your browser'),
      `<code class="provider-code">${esc(userCode)}</code>`);
    if (type === 'browser') return card('status','Waits for the login in your browser',[`The page of ${who} is open. Come back when you are done.`],isPasted ? '' : cancel,
      isPasted ? `<span>If the page shows a code or does not load, paste the code or its address here.</span>${field('type="text" placeholder="Code or address" aria-label="Code or address of the page" required','Continue')}` : '');
    if (type === 'starts') return card('status',`Circus waits for ${esc(name)}…`,[],cancel);
    if (type === 'checks') return card('status',`${esc(name)} saves the login`,[],cancel);
    return card('alert','The login did not work',[esc(reason)],cancel + button({provider,way},'Try again',`Log in to ${who} again`));
  }
  function show(next, focus) {
    screen = next;
    search = '';
    paint(focus);
  }
  function paint(focus) {
    const data = source.providers(id);
    const flow = data.flow;
    // A login that ended without a fault goes back to the list, and the new row has the focus.
    const done = was && !flow && data.list.find(({id}) => id === was)?.connection && was;
    was = flow?.provider;
    if (done) screen = search = '';
    if (asks && !(working().length && data.list.find(({id}) => id === asks)?.connection)) asks = '';
    const isStep = !!(flow || screen);
    if (isStep) finish ??= settingsStep(box,'Add a provider',() => {
      if (source.providers(id).flow) source.providerCancel(id);
      show('','[data-screen=add]');
    });
    const html = isStep ? add(data) : connected(data);
    box.parentElement?.classList.toggle('is-adding',isStep);
    if (html !== shown) {
      const active = box.contains(document.activeElement) ? document.activeElement : undefined;
      const typed = active?.matches('input:not([data-search])') ? active.value : undefined;
      view.innerHTML = shown = html;
      if (typed !== undefined) { const input = view.querySelector('input'); if (input) input.value = typed; }
      // A new question takes the focus only from this part of the page.
      // A card that took the place of the focused one can be gone too: the focus comes back to the next.
      held = !!active || held && !box.getRootNode().activeElement;
      if (held || focus || done) focusOn(done ? `[data-row="${CSS.escape(done)}"] button` : focus);
    } else if (focus) focusOn(focus);
    if (!isStep) {
      finish?.();
      finish = undefined;
    }
  }
  const focusOn = selector => [selector,'input','.login-card button:last-of-type','button'].map(one => one && view.querySelector(one)).find(Boolean)?.focus({preventScroll:true});

  box.addEventListener('click',({target}) => {
    const pressed = target.closest('button');
    if (!pressed) return;
    const {screen:to,out,provider,way,flow,choice,copy,open:page} = pressed.dataset;
    if (to) return show(to,'input');
    if (provider) return source.providerLogin(id,provider,way);
    if (choice) return source.providerAnswer(id,choice);
    if (copy) return navigator.clipboard?.writeText(copy);
    if (page) return open(source.providers(id).flow.question.url,true);
    if (out) {
      if (!working().length) return source.providerLogout(id,out);
      asks = out;
      return paint('[data-flow=stay]');
    }
    if (flow === 'cancel') return source.providerCancel(id);
    if (flow === 'again') return source.providerRead(id);
    if (flow === 'stay' || flow === 'leave') {
      const provider = asks;
      asks = '';
      if (flow === 'leave') source.providerLogout(id,provider);
      paint('[data-screen=add]');
    }
  });
  box.addEventListener('submit',event => {
    event.preventDefault();
    event.stopPropagation();
    source.providerAnswer(id,event.target.elements.value.value.trim());
  });
  box.addEventListener('input',({target}) => {
    if (!('search' in target.dataset)) return;
    search = target.value;
    view.querySelector('.providers-list').innerHTML = matches(source.providers(id));
    shown = add(source.providers(id));
  });
  box.addEventListener('keydown',event => {
    if (event.key !== 'Escape') return;
    if (source.providers(id).flow) source.providerCancel(id);
    else if (screen) show('','[data-screen=add]');
    else return;
    event.stopPropagation();
  });
  return {box,paint:() => paint()};
};
