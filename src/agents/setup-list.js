// The agents that Circus supports, each as one row with its main action. The dialog at the first start and Settings → Agents
// both have it. A row keeps its height in each state: only a press on it opens the command.
const {loginHtml} = require('agents/login-card');
const {chevron} = require('chevron');
const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const clock = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2,'0')}`;

/**
 * source: see setup-source.js. icons: {agent(id), done, copy}. page(id): opens the settings of an agent; without it the
 * rows have no such button. opened(id): the user opened the row. started(id): the user started its installation.
 */
module.exports = function createSetupList({source,icons,page,opened,started,copyText}) {
  const box = document.createElement('div'),open = new Set();
  box.className = 'agent-setup';
  box.innerHTML = '<div class="setup-core"></div><ul class="settings-agents setup-rows"></ul>';
  const [corePlace,rows] = box.children;
  const button = (action, id, label, title) => `<button type="button" class="minibtn" data-setup="${action}" data-agent="${id}" title="${esc(title)}">${label}</button>`;

  function noteOf({step,question,seconds,reason,isIn,account,about}) {
    if (step === 'waits') return source.core().step === 'ready' ? 'Waiting' : 'Waiting for Circus Core';
    if (step === 'installing') return question ? 'Needs your answer' : `Installing ${clock(seconds)}`;
    if (step === 'failed') return `Failed: ${reason}`;
    if (step === 'ready') return isIn ? `Installed · ${account}` : 'Installed. Not logged in yet';
    return about;
  }
  function actionsOf({id,name,step,isIn,loginStep}) {
    if (step === 'installing') return button('cancel',id,'Cancel',`Stop the installation of ${name}`);
    if (step === 'waits') return button('cancel',id,'Cancel',`Do not install ${name}`);
    if (step === 'failed') return button('install',id,'Try again',`Install ${name} again`);
    if (step === 'none') return button('install',id,'Install',`Run the command that installs ${name}`);
    return (isIn ? page ? '' : `<span class="setup-done" title="Ready">${icons.done}</span>` : loginStep ? '' : button('login',id,'Log in',`Log in to ${name}`))
      + (page ? button('page',id,'Settings',`Settings of ${name}`) : '');
  }
  function bodyOf(agent) {
    const {id,step,loginStep,login,name,command,hint} = agent;
    if (step === 'ready') return loginStep ? loginHtml({step:loginStep,after:'open'},{agent:name,...login}) : '';
    if (!open.has(id)) return '';
    return `${hint ? `<p>${esc(hint)}</p>` : ''}<div class="setup-command"><pre>${esc(command)}</pre><button type="button" class="iconbtn copy-block" data-setup="copy" data-agent="${id}" title="Copy the command">${icons.copy}</button></div>`;
  }
  function rowHtml(agent) {
    const {id,name,step,question} = agent,folds = step !== 'ready',isOpen = open.has(id),body = bodyOf(agent);
    const who = `${icons.agent(id)}<span class="setup-name"><b>${esc(name)}${folds ? chevron(isOpen ? '' : 'right') : ''}</b><small>${esc(noteOf(agent))}</small></span>`;
    return `<li data-row="${id}" class="${step === 'failed' ? 'failed' : question ? 'asks' : ''}">${step === 'installing' && !question ? '<div class="setup-progress"></div>' : ''}
      <div class="setup-row">${folds ? `<button type="button" class="setup-who" data-setup="fold" data-agent="${id}" aria-expanded="${isOpen}" title="${isOpen ? 'Hide the command' : 'Show the command'}">${who}</button>` : `<span class="setup-who">${who}</span>`}${actionsOf(agent)}</div>
      ${body ? `<div class="setup-body">${body}</div>` : ''}</li>`;
  }
  function coreHtml() {
    const {step,loaded,size} = source.core();
    // The line stays after the download, so that nothing below it moves.
    if (step === 'ready') return corePlace.shown ? '<div role="status"><span>Circus Core is ready.</span><progress max="1" value="1" aria-hidden="true"></progress></div>' : '';
    if (step === 'failed') return `<div class="failed" role="alert"><span>Circus Core was not downloaded: no connection to github.com.</span>${button('core','','Try again','Download Circus Core again')}</div>`;
    return `<div role="status"><span>Circus gets its own part that runs the agents, one time.</span><span>${loaded} of ${size} MB</span><progress max="${size}" value="${loaded}" aria-label="Download of Circus Core"></progress></div>`;
  }
  // The new markup keeps the focus on the same button, or on the row if the button is gone.
  function put(place, html) {
    if (place.shown === html) return;
    const active = document.activeElement,{setup,agent} = place.contains(active) ? active.dataset : {},had = place.contains(active);
    const {value} = active ?? {},typed = had && active.matches('input') ? value : undefined;
    place.innerHTML = place.shown = html;
    if (!had) return;
    const next = typed !== undefined ? place.querySelector('input') : place.querySelector(`[data-setup="${setup}"][data-agent="${agent}"]`) ?? place.querySelector(`[data-agent="${agent}"]`);
    if (typed) next.value = typed;
    next?.focus({preventScroll:true});
  }
  function paint() {
    put(corePlace,coreHtml());
    put(rows,source.list().map(rowHtml).join(''));
  }
  const rowOf = id => rows.querySelector(`[data-row="${id}"]`);
  const acts = {
    fold(id) {
      const isOpen = !open.delete(id);
      if (isOpen) open.add(id);
      paint();
      rowOf(id).scrollIntoView({block:'nearest'});
      if (isOpen) opened(id);
    },
    install(id) {
      source.install(id);
      started(id);
    },
    copy(id, target) {
      copyText(source.list().find(agent => agent.id === id).command,target);
    },
    cancel:id => source.cancel(id),core:() => source.loadCore(),page:id => page(id),
    login:id => source.login(id,source.list().find(agent => agent.id === id).login.browser ? 'wait' : 'need')
  };
  box.addEventListener('click',({target}) => {
    const {setup,agent} = target.closest('[data-setup]')?.dataset ?? {};
    if (setup) return acts[setup](agent,target.closest('button'));
    const {login} = target.closest('[data-login]')?.dataset ?? {};
    if (login) source.login(target.closest('[data-row]').dataset.row,loginStepOf(login));
  });
  box.addEventListener('submit',event => {
    event.preventDefault();
    source.login(event.target.closest('[data-row]').dataset.row,'send');
  });
  return {box,rows,paint,rowOf,hasFocus:id => !!rowOf(id)?.contains(document.activeElement)};
};
/** The next step after a press on the login card. */
const loginStepOf = action => ({begin:'wait',again:'send','enter-key':'key'})[action];
module.exports.loginStepOf = loginStepOf;
