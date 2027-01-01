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

function feedbackFiles(form,selection) {
  const {create} = require('embeds/insert'),{sizeText} = require('files/formats');
  const service = shell.feedback,generate = form.querySelector('[value=generate]');
  const area = form.querySelector('.feedback-files'),get = selector => area.querySelector(selector);
  area.innerHTML = `
    <input type="file" accept="image/png,image/jpeg,image/webp" multiple hidden>
    <div class="card-actions"><button type="button" class="add" title="Choose PNG, JPEG or WebP pictures for the ZIP">Add pictures</button></div>
    <div class="pictures"></div>
    <p class="feedback-error" role="alert" hidden></p>
    <div class="feedback-zip" hidden>
      <p>GitHub uploads the ZIP as soon as you drop it. Anyone with the link can read it, even if you close the draft without posting.</p>
      <div class="zip-file" title="Drag the ZIP into the GitHub issue">${actionIcon('document')}<span></span></div>
      <div class="card-actions"><button type="button" class="show" title="Select the ZIP in File Explorer">Show in folder</button></div>
    </div>`;
  const input = get('input'),add = get('.add'),pictures = get('.pictures');
  const saved = get('.feedback-zip'),file = get('.zip-file'),error = get('[role=alert]');
  let revision = 0,saving = false;
  function alert(message) {
    error.textContent = message;
    error.hidden = !message;
    if (message) reveal(error);
  }
  function invalidate() {
    revision++;
    saved.hidden = true;
    alert('');
    const {report,events,system} = selection();
    generate.disabled = saving || add.disabled || !(report || events || system || pictures.childElementCount);
  }
  add.onclick = () => input.click();
  input.onchange = async () => {
    const chosen = [...input.files];
    input.value = '';
    if (!chosen.length) return;
    add.disabled = true;
    invalidate();
    let failed = false;
    for (const picture of chosen) {
      try {
        const png = await feedbackPicture(picture);
        if (!form.isConnected) return;
        const image = create('img',{src:png,alt:'Picture for the report',draggable:false});
        const remove = create('button',{type:'button',title:'Remove this picture from the ZIP',textContent:'Remove'});
        const row = create('div',{className:'feedback-picture'},image,create('div',{className:'card-actions'},remove));
        remove.onclick = () => {
          row.remove();
          invalidate();
          add.focus();
        };
        pictures.append(row);
      } catch {failed = true}
    }
    add.disabled = false;
    invalidate();
    if (failed) alert('Could not read a picture. Choose a PNG, JPEG or WebP file.');
    else reveal(pictures);
  };
  async function save() {
    if (generate.disabled) return;
    const generation = revision;
    saving = generate.disabled = true;
    generate.textContent = 'Saving…';
    saved.hidden = true;
    alert('');
    try {
      const result = await service.ask('save',{...selection(),pictures:[...pictures.querySelectorAll('img')].map(img => img.src)});
      if (revision !== generation || !form.isConnected) return;
      // The upload limit counts decimal bytes, not multiples of 1024.
      const size = result.bytes < 1_000_000 ? sizeText(result.bytes) : (Math.ceil(result.bytes / 100_000) / 10) + ' MB';
      if (!result.name) return alert(`The ZIP is ${size} and exceeds 25 MB. Remove items and generate it again.`);
      file.querySelector('span').textContent = `Drag ${result.name} · ${size}`;
      saved.hidden = false;
      reveal(saved,form.querySelector('.actions'));
    } catch {
      if (revision === generation) alert('Could not save the ZIP in Downloads. Try Generate report again.');
    } finally {
      saving = generate.disabled = false;
      generate.textContent = 'Generate report';
      if (revision !== generation) invalidate();
    }
  }
  function use(op) {
    const generation = revision;
    service.ask(op).catch(() => {
      if (generation === revision) alert('Could not use the ZIP. Generate it again.');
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
  return {invalidate,generate:save};
}
