// Feedback in the sidebar and the two ways to offer an issue after a failure.
const feedbackKinds = {
  bug:{name:'Report a bug',icon:'Warning',place:'GitHub Issues'},
  idea:{name:'Suggest an idea',icon:'Lightbulb',place:'GitHub Discussions'},
  other:{name:'Share other feedback',icon:'Chat',place:'GitHub Discussions'}
};
function feedbackDialog(title,icon,body,press,parent) {
  dialog.style.removeProperty('--feedback-top');
  showDialog(title,body,value => {
    if (value === 'back') parent.open();
    else if (value) press(value);
  });
  const heading = dialog.querySelector('h2');
  heading.parentElement.classList.add('feedback');
  heading.insertAdjacentHTML('afterbegin',libraryMark(icon));
  const bar = dialog.ownerDocument.createElement('div');
  bar.className = 'feedback-head';
  heading.replaceWith(bar);
  if (parent) {
    const path = require('breadcrumbs').createBreadcrumbs({leads:true});
    path.show([parent]);
    bar.innerHTML = `<button class="icon-button" value="back" title="${esc(parent.title)}" aria-label="${esc(parent.title)}">${require('back-icon')}</button>`;
    bar.append(path.element);
  }
  bar.append(heading);
  bar.insertAdjacentHTML('beforeend',`<button class="icon-button" value="cancel" title="Close (Esc)" aria-label="Close">${require('cross').cross}</button>`);
}

function chooseFeedback(selected = 'bug') {
  feedbackDialog('Feedback','Comment',`
    <div class="feedback-options">${Object.entries(feedbackKinds).map(([id,{name,icon,place}]) =>
      `<button value="${id}" title="Review before opening ${place}">
        ${libraryMark(icon)}<span>${name}</span><small>${place}</small>${chevron('right')}
      </button>`).join('')}</div>`,kind => reviewFeedback(kind));
  const options = dialog.querySelector('.feedback-options');
  options.querySelector(`[value="${selected}"]`).focus({preventScroll:true});
}

function feedbackReport() {
  let current = '';
  const {create,createCopyButton} = require('embeds/insert');
  const copy = createCopyButton(chat().demo.copyIcon,'Copy report',async () => {
    const report = current;
    try {
      await shell.page.navigator.clipboard.writeText(report);
      if (current !== report) return;
      if (card.body.querySelector('textarea')) card.body.textContent = report;
      card.note('Copied');
      setTimeout(() => card.note(''),2000);
    } catch {
      if (current !== report || !dialog.contains(copy)) return;
      const field = create('textarea',{readOnly:true,rows:report.split('\n').length,value:report});
      field.setAttribute('aria-label','Report details');
      const hint = create('p',{textContent:'Clipboard access is off. Copy the selected text manually.'});
      hint.setAttribute('role','status');
      card.body.replaceChildren(field,hint);
      card.element.open = true;
      field.select();
    }
  });
  const lead = create('span',{innerHTML:actionIcon('document')}).firstElementChild;
  const card = require('cards').createCard({name:'Report',lead,actions:[copy],open:true,
    toggled:open => {if (open) reveal(card.element)}});
  card.body.classList.add('feedback-preview');
  card.element.querySelector('summary').addEventListener('click',() => {
    // Keep the header under the pointer while the dialog changes height.
    dialog.style.setProperty('--feedback-top',dialog.getBoundingClientRect().top + 'px');
  });
  dialog.querySelector('.feedback-report').replaceWith(card.element);
  return report => {
    if (report === current && report) return;
    current = report;
    card.note('');
    card.element.hidden = !report;
    card.body.textContent = report;
  };
}

// Use the very same text for the card, clipboard and issue. No exception or session data goes into a draft.
function bugReport(incident) {
  const version = incident?.version ?? chat().demo.version();
  const number = typeof version === 'string' && /^\d{1,9}(?:\.\d{1,9}){1,3}$/.test(version) ? version : 'unknown';
  const lines = ['Version: ' + require('edition').name + ' ' + number];
  if (incident) lines.push('Component: ' + incident.component,'Error code: ' + incident.code);
  return lines.join('\n');
}

function reviewFeedback(kind,incident) {
  const {name,icon,place} = feedbackKinds[kind];
  const bug = kind === 'bug',service = bug && shell.feedback;
  const parent = incident ? null : {name:'Feedback',icon:libraryMark('Comment'),title:'Back to Feedback',open:() => chooseFeedback(kind)};
  feedbackDialog(incident?.title ?? name,icon,`
    <p>Your post on ${place} will be public. ${bug ? 'Check the text before you open it.' : 'Circus sends no diagnostics.'}</p>
    <div class="feedback-fields">
      <label>Title<input type="text" name="title"></label>
      <label>Description<textarea name="description" rows="3"></textarea></label>
      ${bug ? '<label>Steps to reproduce<textarea name="steps" rows="2"></textarea></label><div class="feedback-report"></div>' : ''}
    </div>
    ${service ? '<div class="feedback-diagnostics"></div><div class="feedback-files"></div>' : ''}
    ${incident ? '<label><input name="stop" type="checkbox">Don’t ask again after errors or crashes</label>' : ''}
    <p class="feedback-error" role="alert" hidden>Could not open the browser. Try again${bug ? ' or copy the report' : ''}.</p>
    <div class="actions">
      ${service ? '<button value="generate" title="Save the reviewed files as a ZIP in Downloads">Generate report</button>' : ''}
      <button value="open" title="Open a draft in ${place}">Open on GitHub</button>
    </div>`,value => {
      if (value === 'open') openDraft();
      if (value === 'generate') files.generate();
    },parent);
  const form = dialog.querySelector('.feedback'),get = selector => form.querySelector(selector);
  const preview = bug && feedbackReport();
  const button = get('[value=open]'),failure = get('.feedback-error');
  const stop = get('[name=stop]');
  if (stop) stop.onchange = () => setAsks('feedback',!stop.checked);
  function draft() {
    const title = get('[name=title]').value,description = get('[name=description]').value;
    const steps = get('[name=steps]')?.value;
    const details = bug && service?.state.enabled !== false ? bugReport(incident) : '';
    const body = [description,steps && 'Steps to reproduce:\n' + steps,details].filter(Boolean).join('\n\n');
    return {title,body,report:[title,body].filter(Boolean).join('\n\n')};
  }
  async function openDraft() {
    const {title,body} = draft();
    const project = 'https://github.com/alexshpunt/circus-app/';
    const path = bug ? 'issues/new' : 'discussions/new';
    const query = bug ? [] : ['category=' + (kind === 'idea' ? 'ideas' : 'general')];
    if (body) query.push('body=' + encodeURIComponent(body.toWellFormed()));
    if (title) query.push('title=' + encodeURIComponent(title.toWellFormed()));
    button.disabled = true;
    let opened;
    try {opened = await shell.openFeedback?.(project + path + (query.length ? '?' + query.join('&') : ''))} catch {}
    if (!dialog.open || !dialog.contains(button)) return;
    failure.hidden = !!opened;
    button.textContent = opened ? 'Open on GitHub' : 'Try again';
    button.disabled = false;
    if (!opened) reveal(failure,button);
  }
  const diagnostics = service && feedbackDiagnostics(form,changed);
  const files = service && feedbackFiles(form,() => ({report:draft().report,...diagnostics.selection()}));
  function changed() {
    if (bug) preview(draft().report);
    if (files) files.invalidate();
  }
  get('.feedback-fields').oninput = changed;
  changed();
  // An offer can arrive in the middle of typing. Enter must not send anything then.
  (incident ? get('[value=cancel]') : get('[name=title]')).focus({preventScroll:true});
}

function offerReport(incident) {
  if (!asks('feedback') || dialog.open || !mount.isConnected || shell.page.document.querySelector(':modal')) return;
  if (mount.hidden) {
    showPanel(true);
    dialog.addEventListener('close',restorePanel,{once:true});
  }
  reviewFeedback('bug',incident);
}

function offerCrashReport(version) {
  offerReport({title:'Circus closed unexpectedly',component:'App window',code:'WINDOW_EXIT',version});
}

// Only the app and its chats, not sites, embedded documents or agents. A rejected request alone is not a bug.
function watchErrors(page) {
  const component = page === shell.page ? 'App window' : 'Chat';
  const offer = () => {
    if (shell.feedback?.state.enabled) shell.feedback.ask('event',{code:page === shell.page ? 'JS_APP' : 'JS_CHAT'}).catch(() => {});
    offerReport({title:'An internal error occurred',component,code:'JS_ERROR'});
  };
  page.addEventListener('error',({error}) => {
    if (error instanceof page.Error) offer();
  });
  page.addEventListener('unhandledrejection',({reason}) => {
    // A failed fetch is a TypeError. Do not guess from its message.
    if (reason instanceof page.ReferenceError || reason instanceof page.RangeError || reason instanceof page.SyntaxError) offer();
  });
}
