// The page never reads a log file. It asks for one snapshot and keeps the selected columns as displayed text.
function feedbackDiagnostics(form,incident,changed,paint) {
  const service = shell.feedback;
  const card = require('cards').createCard({name:'Local diagnostics',toggled:open => {
    if (!open) return;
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
    <p class="feedback-error" role="alert" hidden></p>`;
  const get = selector => card.body.querySelector(selector);
  const off = get('[name=off]'),dumps = get('[name=dumps]'),record = get('.record'),update = get('.refresh');
  const fields = form.querySelector('.feedback-selection'),error = get('[role=alert]');
  const warning = form.querySelector('.feedback-snapshot');
  let revision = 0,enabled = service.state.enabled;
  const groups = new Map(),excluded = new Set();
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
    groups.clear();
    excluded.clear();
    warning.hidden = true;
    fields.replaceChildren();
    update.disabled = false;
    changed();
    if (enabled) refresh();
  };
  async function request(control,op,data) {
    alert('');
    control.disabled = true;
    paint();
    try {await service.ask(op,data)}
    catch {
      alert(op === 'configure' ? 'Could not save this choice. Check it again after restarting Circus.'
        : op === 'folder' ? 'Could not open the log folder.' : 'Could not write the recording.');
    } finally {
      control.disabled = false;
      render();
      paint();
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

  function group(key,name,entries,format) {
    if (!entries.length) {
      groups.delete(key);
      return;
    }
    const previous = groups.get(key);
    const all = Object.assign(document.createElement('input'),{type:'checkbox'});
    all.setAttribute('aria-label','Include '+name);
    const box = require('cards').createCard({name,lead:all,open:previous?.element.open,
      toggled:open => {if (open) reveal(box.element)}});
    const rows = document.createElement('div');
    rows.className = 'feedback-columns';
    const options = entries.map(([field,label]) => {
      const row = document.createElement('label');
      const checked = !excluded.has(field);
      const input = Object.assign(document.createElement('input'),{type:'checkbox',name:field,checked});
      row.append(input,label);
      rows.append(row);
      return input;
    });
    box.body.append(rows);
    const output = document.createElement('div');
    if (key === 'events') {
      output.className = 'feedback-preview';
      output.tabIndex = 0;
      box.body.append(output);
    }
    const value = () => format(options.filter(input => input.checked).map(input => input.name));
    function preview() {
      const count = options.filter(input => input.checked).length;
      all.checked = count === options.length;
      all.indeterminate = count > 0 && !all.checked;
      box.note(count+' / '+options.length);
      if (key !== 'events') return;
      output.textContent = value();
      output.hidden = !output.textContent;
      output.scrollTop = output.scrollHeight;
    }
    box.element.onchange = event => {
      if (event.target === all) for (const input of options) input.checked = all.checked;
      for (const input of options) {
        if (input.checked) excluded.delete(input.name);
        else excluded.add(input.name);
      }
      preview();
      changed();
    };
    groups.set(key,{element:box.element,value});
    fields.append(box.element);
    preview();
  }
  function selection() {
    const read = key => groups.get(key)?.value() ?? '';
    return {report:read('report'),events:read('events'),system:read('system')};
  }
  function show({events,system}) {
    fields.replaceChildren();
    function details(key,name,values,keys) {
      const line = field => field+': '+values[field];
      group(key,name,keys.filter(field => values[field]).map(field => [field,line(field)]),
        selected => selected.map(line).join('\n'));
    }
    if (incident) {
      const version = incident.version ?? chat().demo.version();
      const number = /^\d{1,9}(?:\.\d{1,9}){1,3}$/.test(version) ? version : 'unknown';
      const error = {Version:require('edition').name+' '+number,Component:incident.component,'Error code':incident.code};
      details('report','Error',error,Object.keys(error));
    }
    if (events.length) {
      group('events','Log',[['time','Time'],['component','Component'],['code','Error code']],
        keys => keys.length ? events.map(row => keys.map(key => row[key]).join(' ')).join('\n') : '');
    } else groups.delete('events');
    details('system','System',system,['Windows','Architecture','RAM','Circus','WebView2']);
  }
  async function refresh() {
    const generation = ++revision;
    update.disabled = true;
    warning.hidden = true;
    paint();
    try {
      const result = await service.ask('snapshot');
      if (generation !== revision || !form.isConnected) return;
      const before = selection();
      show(result);
      if (JSON.stringify(before) !== JSON.stringify(selection())) changed();
    } catch {
      if (generation === revision) warning.hidden = false;
    } finally {
      if (generation === revision) {
        update.disabled = false;
        paint();
      }
    }
  }
  render();
  if (enabled) refresh();
  return {selection,busy:() => update.disabled || off.disabled};
}
