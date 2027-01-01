// The page never reads a log file. It asks for one snapshot and keeps the selected columns as displayed text.
function feedbackDiagnostics(form,changed) {
  const service = shell.feedback;
  const card = require('cards').createCard({name:'Local diagnostics',toggled:open => {
    if (!open) return;
    if (!snapshot && service.state.enabled) refresh();
    reveal(card.element);
  }});
  card.element.classList.add('feedback-diagnostics');
  form.querySelector('.feedback-diagnostics').replaceWith(card.element);
  card.body.innerHTML = `
    <label><input name="off" type="checkbox">Turn off all telemetry</label>
    <p>Applies to all windows. Turning it off stops recording and crash notes. Existing files stay on this computer.</p>
    <div class="feedback-on">
      <label><input name="dumps" type="checkbox">Save local crash dumps</label>
      <p>Memory can contain secrets. Dumps never go into the ZIP.</p>
      <div class="card-actions">
        <button type="button" class="record"></button>
        <button type="button" class="folder" title="Open the local logs in File Explorer">Open log folder</button>
      </div>
      <div class="card-actions">
        <button type="button" class="refresh" title="Replace the preview with the latest events and system details">Refresh preview</button>
      </div>
    </div>
    <p class="feedback-error" role="alert" hidden></p>
    <div class="feedback-selection"></div>`;
  const get = selector => card.body.querySelector(selector);
  const off = get('[name=off]'),dumps = get('[name=dumps]'),record = get('.record'),update = get('.refresh');
  const fields = get('.feedback-selection'),error = get('[role=alert]');
  let snapshot,revision = 0,enabled = service.state.enabled;
  const alert = message => {
    error.hidden = !message;
    error.textContent = message;
    if (message) reveal(error);
  };
  function render() {
    const {enabled,dumps:keep,recording} = service.state;
    off.checked = !enabled;
    dumps.checked = keep;
    get('.feedback-on').hidden = !enabled;
    record.textContent = record.title = recording ? 'Stop recording' : 'Start recording';
    card.note(!enabled ? 'Off' : recording ? 'Recording' : '');
  }
  card.element.sync = () => {
    render();
    if (enabled === service.state.enabled) return;
    enabled = service.state.enabled;
    revision++;
    snapshot = null;
    fields.replaceChildren();
    update.disabled = false;
    changed();
    if (enabled && card.element.open) refresh();
  };
  async function request(control,op,data) {
    alert('');
    control.disabled = true;
    try {await service.ask(op,data)}
    catch {
      alert(op === 'configure' ? 'Could not save this choice. Check it again after restarting Circus.'
        : op === 'folder' ? 'Could not open the log folder.' : 'Could not write the recording.');
    } finally {
      control.disabled = false;
      render();
    }
  }
  off.onchange = () => request(off,'configure',{enabled:!off.checked});
  dumps.onchange = () => request(dumps,'configure',{dumps:dumps.checked});
  record.onclick = () => request(record,'record',{recording:!service.state.recording});
  get('.folder').onclick = () => request(get('.folder'),'folder');
  update.onclick = () => {
    alert('');
    refresh();
  };

  const columns = {time:'Time',component:'Component',code:'Error code'};
  const system = ['Windows','Architecture','RAM','Circus','WebView2'];
  const selected = () => [...fields.querySelectorAll('input:checked')].map(input => input.name);
  async function refresh() {
    if (update.disabled || !service.state.enabled) return;
    const generation = ++revision;
    update.disabled = true;
    try {
      const result = await service.ask('snapshot');
      if (generation !== revision || !form.isConnected) return;
      const before = selection();
      snapshot = result;
      const keep = selected();
      const choice = (key,label) => `<label><input type="checkbox" name="${key}"${keep.includes(key) ? ' checked' : ''}>${esc(label)}</label>`;
      fields.innerHTML = `
        <p>Choose what goes into the ZIP. Nothing here goes into the GitHub text.</p>
        ${snapshot.events.length ? '<div class="feedback-columns">' + Object.entries(columns).map(([key,label]) => choice(key,label)).join('') + '</div>' : '<p>No recorded events.</p>'}
        <div class="feedback-preview" tabindex="0" hidden></div>
        ${system.filter(key => snapshot.system[key]).map(key => choice(key,key + ': ' + snapshot.system[key])).join('')}`;
      const after = preview();
      if (before.events !== after.events || before.system !== after.system) changed();
    } catch {
      if (generation === revision) alert('Could not read diagnostics. Refresh the preview to try again.');
    } finally {
      if (generation === revision) update.disabled = false;
    }
  }
  function selection() {
    if (!snapshot || !service.state.enabled) return {events:'',system:''};
    const keys = selected(),log = Object.keys(columns).filter(key => keys.includes(key));
    return {
      events:log.length ? snapshot.events.map(row => log.map(key => row[key]).join(' ')).join('\n') : '',
      system:system.filter(key => keys.includes(key)).map(key => key + ': ' + snapshot.system[key]).join('\n')
    };
  }
  function preview() {
    const output = get('.feedback-preview');
    const current = selection();
    output.textContent = current.events;
    output.hidden = !output.textContent;
    output.scrollTop = output.scrollHeight;
    return current;
  }
  fields.onchange = () => {
    preview();
    changed();
  };
  render();
  return {selection};
}
