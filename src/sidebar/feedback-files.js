// Decode once. Neither the file name nor headers from the original picture enter the report.
async function feedbackPicture(file) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Unsupported picture');
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d').drawImage(bitmap,0,0);
    const png = canvas.toDataURL('image/png');
    // No state: a canvas that exceeds the browser limit returns no pixels. It has the same alert as a bad file.
    if (!png.startsWith('data:image/png;base64,')) throw new Error('No picture');
    return png;
  } finally {bitmap.close()}
}

// Keep the report's pictures out of the chat and its draft store.
let feedbackViewer;
function feedbackMessage(form,changed,paint) {
  const assets = new Map();
  const placeholder = 'Describe the problem. Paste or drop pictures here.';
  const error = form.querySelector('.feedback-picture-error');
  let next = 0,reading = 0;
  function preview(image) {
    if (!feedbackViewer) {
      feedbackViewer = require('editor/image-viewer')({opening:() => {}});
      workspace.body.append(feedbackViewer.element);
    }
    feedbackViewer.open(image);
  }
  function attachmentShelf(options) {
    return require('editor/attachment-shelf')({...options,assets,chevron,preview,assetView(id) {
      const {url,name} = assets.get(id);
      return Object.assign(document.createElement('img'),{src:url,alt:name,draggable:false});
    }});
  }
  const editor = require('editor/answer-field')({
    draftEditor:{attachmentShelf},composerIcon:window.demo.composerIcon,textIcon:window.demo.textIcon,voice:window.demo.wordsOnly,look:'icon-button',receiveFiles,
    changed({files}) {
      if (files.length !== assets.size) {
        for (const id of assets.keys()) if (!files.includes(id)) assets.delete(id);
        show();
        editor.focus();
      }
      changed();
    }
  });
  const input = editor.element.querySelector('textarea');
  input.rows = 8;
  editor.element.querySelector('input').accept = 'image/png,image/jpeg,image/webp';
  editor.element.querySelector('.attach').classList.add('icon-button');
  form.querySelector('textarea').replaceWith(editor.element);
  function show() {
    editor.paint({text:input.value,files:[...assets.keys()],placeholder});
    for (const button of editor.element.querySelectorAll('.remove-image')) button.classList.add('icon-button');
  }
  async function receiveFiles(files) {
    if (!files.length) return;
    reading++;
    changed();
    error.hidden = true;
    for (const file of files) {
      try {
        const url = await feedbackPicture(file);
        if (!form.isConnected || !form.closest('dialog[open]')) return;
        const id = ++next;
        assets.set(id,{url,name:'Picture '+id});
        show();
      } catch {
        error.hidden = false;
        reveal(error);
      }
    }
    reading--;
    paint();
  }
  show();
  return {finish:editor.finish,busy:() => reading > 0,pictures:() => [...assets.values()].map(item => item.url)};
}

function feedbackFiles(form) {
  const {sizeText} = require('files/formats');
  const service = shell.feedback;
  const area = form.querySelector('.feedback-files'),get = selector => area.querySelector(selector);
  area.innerHTML = `
    <p class="feedback-error" role="alert" hidden></p>
    <div class="feedback-zip" hidden>
      <p>Drag the ZIP into the issue to attach it. GitHub uploads it on drop. Anyone with the link can read it, even if you never post.</p>
      <div class="zip-file" title="Drag the ZIP into the GitHub issue">${actionIcon('document')}<span></span></div>
      <div class="card-actions"><button type="button" class="show" title="Select the ZIP in File Explorer">Show in folder</button></div>
    </div>`;
  const saved = get('.feedback-zip'),file = get('.zip-file'),error = get('[role=alert]');
  let revision = 0;
  function alert(message) {
    error.textContent = message;
    error.hidden = !message;
    if (message) reveal(error);
  }
  function invalidate() {
    revision++;
    saved.hidden = true;
    alert('');
  }
  async function save({report,events,system},pictures,message) {
    if (!saved.hidden || !(report || events || system || pictures.length)) return true;
    const generation = revision;
    alert('');
    try {
      const result = await service.ask('save',{report:[message,report].filter(Boolean).join('\n\n'),events,system,pictures});
      if (revision !== generation || !form.isConnected || !form.closest('dialog[open]')) return false;
      // The upload limit counts decimal bytes, not multiples of 1024.
      const size = result.bytes < 1_000_000 ? sizeText(result.bytes) : (Math.ceil(result.bytes / 100_000) / 10) + ' MB';
      if (!result.name) return alert(`The ZIP is ${size} and exceeds 25 MB. Remove items and try again.`);
      file.querySelector('span').textContent = `Drag ${result.name} · ${size}`;
      saved.hidden = false;
      reveal(saved,form.querySelector('.actions'));
      return true;
    } catch {
      if (revision === generation) alert('Could not save the ZIP in Downloads. Try again.');
    }
  }
  function use(op) {
    const generation = revision;
    service.ask(op).catch(() => {
      if (generation !== revision) return;
      invalidate();
      alert('Could not use the ZIP. Press Open on GitHub to save it again.');
    });
  }
  get('.show').onclick = () => use('show');
  file.onpointerdown = event => {
    if (event.button !== 0 || !event.isPrimary) return;
    file.setPointerCapture(event.pointerId);
    file.onpointermove = move => {
      // No state: pointer capture needs a real pointer. checks/feedback.cjs drags the ZIP in Chromium.
      if (move.pointerId !== event.pointerId || !(move.buttons & 1) || saved.hidden) return;
      if (Math.hypot(move.clientX-event.clientX,move.clientY-event.clientY) < threshold) return;
      file.releasePointerCapture(event.pointerId);
      file.onpointermove = null;
      use('drag');
    };
  };
  file.onlostpointercapture = () => {file.onpointermove = null};
  return {invalidate,save};
}
