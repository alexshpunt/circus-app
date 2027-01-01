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

function feedbackReport(report) {
  const {create,createCopyButton} = require('embeds/insert');
  const copy = createCopyButton(chat().demo.copyIcon,'Copy report',async () => {
    try {
      await shell.page.navigator.clipboard.writeText(report);
      if (card.body.querySelector('textarea')) card.body.textContent = report;
      card.note('Copied');
      setTimeout(() => card.note(''),2000);
    } catch {
      if (!dialog.contains(copy)) return;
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
  card.body.textContent = report;
  card.element.querySelector('summary').addEventListener('click',() => {
    // Keep the header under the pointer while the dialog changes height.
    dialog.style.setProperty('--feedback-top',dialog.getBoundingClientRect().top + 'px');
  });
  dialog.querySelector('.feedback-report').replaceWith(card.element);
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
  const report = kind === 'bug' ? bugReport(incident) : '';
  const parent = incident ? null : {name:'Feedback',icon:libraryMark('Comment'),title:'Back to Feedback',open:() => chooseFeedback(kind)};
  feedbackDialog(incident?.title ?? name,icon,`
    <p class="feedback-error" role="alert" hidden>Could not open the browser. Try again${report ? ' or copy the report' : ''}.</p>
    ${report ? '<div>Describe the bug on GitHub. You can edit this report before you post the public issue.</div><div class="feedback-report"></div>'
      : `<div>Write your ${kind === 'idea' ? 'idea' : 'feedback'} in GitHub Discussions. Your post will be public. Circus sends no diagnostics.</div>`}
    ${incident ? '<label><input type="checkbox">Don’t ask again after errors or crashes</label>' : ''}
    <div class="actions">
      <button value="open" title="Open a draft in ${place}">Open on GitHub</button>
    </div>`,async () => {
    const button = dialog.querySelector('[value=open]');
    button.disabled = true;
    const project = 'https://github.com/alexshpunt/circus-app/';
    const form = report ? 'issues/new?body=' + encodeURIComponent(report)
      : 'discussions/new?category=' + (kind === 'idea' ? 'ideas' : 'general');
    let opened;
    try {opened = await shell.openFeedback?.(project + form)} catch {}
    if (!dialog.open || !dialog.contains(button)) return;
    if (opened) return dialog.close();
    dialog.querySelector('.feedback-error').hidden = false;
    button.textContent = 'Try again';
    button.disabled = false;
    button.focus();
  },parent);
  if (report) feedbackReport(report);
  const stop = dialog.querySelector('input');
  if (stop) stop.onchange = () => setAsks('feedback',!stop.checked);
  // An offer can arrive in the middle of typing. Enter must not send anything then.
  dialog.querySelector(incident ? '[value=cancel]' : '[value=open]').focus({preventScroll:true});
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
  const offer = () => offerReport({title:'An internal error occurred',component,code:'JS_ERROR'});
  page.addEventListener('error',({error}) => {
    if (error instanceof page.Error) offer();
  });
  page.addEventListener('unhandledrejection',({reason}) => {
    // A failed fetch is a TypeError. Do not guess from its message.
    if (reason instanceof page.ReferenceError || reason instanceof page.RangeError || reason instanceof page.SyntaxError) offer();
  });
}
