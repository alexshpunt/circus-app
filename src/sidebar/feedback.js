// Feedback in the sidebar and the two ways to offer an issue after a failure.
const feedbackKinds = {
  bug:{name:'Report a bug',icon:'Warning',place:'GitHub Issues'},
  idea:{name:'Suggest an idea',icon:'Lightbulb',place:'GitHub Discussions'},
  other:{name:'Share other feedback',icon:'Chat',place:'GitHub Discussions'}
};
function feedbackDialog(title,icon,body,press,parent) {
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

function reviewFeedback(kind,incident) {
  const {name,icon,place} = feedbackKinds[kind];
  const bug = kind === 'bug',service = bug && shell.feedback;
  const parent = incident ? null : {name:'Feedback',icon:libraryMark('Comment'),title:'Back to Feedback',open:() => chooseFeedback(kind)};
  feedbackDialog(incident?.title ?? name,icon,`
    <p>The first nonempty line is the title. Your post on ${place} will be public.</p>
    <textarea rows="8" aria-label="Message" placeholder="Write your message"></textarea>
    ${service ? `
      <p class="feedback-picture-error feedback-error" role="alert" hidden>Could not read a picture. Choose a PNG, JPEG or WebP file.</p>
      <p>Circus saves checked details and pictures in a local ZIP. You attach it yourself.</p>
      <div class="feedback-selection"></div>
      <p class="feedback-snapshot feedback-error" role="alert" hidden>Could not read diagnostics. Use Refresh preview in Local diagnostics to try again.</p>
      <div class="feedback-diagnostics"></div>
      <div class="feedback-files"></div>` : ''}
    ${incident ? '<label><input name="stop" type="checkbox">Don’t ask again after errors or crashes</label>' : ''}
    <p class="feedback-browser feedback-error" role="alert" hidden>Could not open the browser. Try again or copy your message.</p>
    <div class="actions">
      <button value="open" title="Open a draft in ${place}">Open on GitHub</button>
    </div>`,value => {
      if (value === 'open') openDraft();
    },parent);
  const form = dialog.querySelector('.feedback'),get = selector => form.querySelector(selector);
  const button = get('[value=open]'),failure = get('.feedback-browser');
  const stop = get('[name=stop]');
  if (stop) stop.onchange = () => setAsks('feedback',!stop.checked);
  let busy = false,revision = 0,diagnostics;
  const files = service && feedbackFiles(form);
  const message = service ? feedbackMessage(form,changed,paint) : null;
  const input = get('textarea'),field = message ?? window.demo.textField(input,{isInDialog:true});
  if (service) diagnostics = feedbackDiagnostics(form,incident,changed,paint);
  else input.oninput = changed;
  function paint() {
    button.disabled = busy || !!diagnostics?.busy() || !!message?.busy();
    button.textContent = failure.hidden ? 'Open on GitHub' : 'Try again';
  }
  function changed() {
    revision++;
    failure.hidden = true;
    if (files) files.invalidate();
    paint();
  }
  async function openDraft() {
    if (button.disabled || !await field.finish() || !form.isConnected) return;
    const generation = revision;
    const current = () => revision === generation && dialog.open && form.isConnected;
    const text = input.value.replace(/^(?:[^\S\n]*\n)+/,'');
    const [first,...rest] = text.split('\n'),title = first.trim(),body = rest.join('\n');
    const project = 'https://github.com/alexshpunt/circus-app/';
    const path = bug ? 'issues/new' : 'discussions/new';
    const query = bug ? [] : ['category=' + (kind === 'idea' ? 'ideas' : 'general')];
    if (body) query.push('body=' + encodeURIComponent(body.toWellFormed()));
    if (title) query.push('title=' + encodeURIComponent(title.toWellFormed()));
    busy = true;
    failure.hidden = true;
    paint();
    try {
      if (files && !await files.save(diagnostics.selection(),message.pictures(),text)) return;
      if (!current()) return;
      let opened;
      try {opened = await shell.openFeedback?.(project + path + (query.length ? '?' + query.join('&') : ''))} catch {}
      if (!opened && current()) {
        failure.hidden = false;
        reveal(failure,button);
      }
    } finally {
      busy = false;
      paint();
    }
  }
  paint();
  // An offer can arrive in the middle of typing. Enter must not send anything then.
  (incident ? get('[value=cancel]') : input).focus({preventScroll:true});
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
