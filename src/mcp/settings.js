// Settings → MCP servers: the servers whose tools scripts can call, for all agents that work with scripts.
const {chevron} = require('chevron');
const createAddServer = require('mcp/add');
const NAMES = {claude:'Claude Code',codex:'Codex',opencode:'OpenCode'};

/** servers: from client.js. source: the settings. agents(): [{id, name, codemode}] of this machine, as in Settings → Tools. openTools(): goes to Settings → Tools. settingsStep: see step() in settings/index.js. */
module.exports = function createMcpSettings({servers,source,agents,openTools,harnessIcon,esc,toast,settingsStep}) {
  const box = document.createElement('div');
  box.className = 'settings-mcp';
  box.innerHTML = `<h2>MCP servers</h2>
    <p>Scripts can call the tools of these servers. All agents that work with scripts share the list, and one login is enough for all of them.</p>
    <p class="mcp-problem" role="status"></p>
    <p class="mcp-agents"></p>
    <ul class="mcp-list"></ul>
    <p class="mcp-undo" role="status"></p>
    <p class="mcp-empty">No servers yet.</p>
    <div data-place="add"></div>
    <p>Scripts do not ask before they call a tool, also when it changes something. Turn off the tools that an agent must not use. The settings of the agents themselves stay as they are.</p>`;
  const list = box.querySelector('ul'),who = box.querySelector('.mcp-agents'),empty = box.querySelector('.mcp-empty'),problem = box.querySelector('.mcp-problem'),removed = box.querySelector('.mcp-undo');
  let undo;
  /** A failed change leaves the list as it is, so the page draws it again. */
  const tried = work => work.catch(error => { toast(error.message); shown = ''; paint(); });
  const opened = new Set();
  const add = createAddServer({servers,names:NAMES,harnessIcon,esc,settingsStep,added(id) { opened.clear(); paint(); list.querySelector(`[data-key="open ${id}"]`)?.focus(); }});
  box.querySelector('[data-place]').replaceWith(add.box);
  const button = (action, id, label, title) => `<button type="button" class="minibtn" data-do="${action}" data-id="${id}" data-key="${action} ${id}" title="${esc(title)}">${label}</button>`;
  function stateOf({state,tools,name}) {
    const on = tools.filter(tool => tool.on).length;
    if (state === 'ready') return `${on === tools.length ? on : `${on} of ${tools.length}`} ${tools.length === 1 ? 'tool' : 'tools'}`;
    return {off:'Off',connecting:'Connects…',login:'Needs a login',waiting:'Waits for your browser…',failed:'Does not work'}[state] ?? name;
  }
  const actionOf = ({id,state,name}) => ({
    login:button('login',id,'Log in',`Log in to ${name} in your browser`),
    waiting:button('cancel',id,'Cancel','Stop this login'),
    failed:button('retry',id,'Try again',`Connect to ${name} again`)
  })[state] ?? '';
  function details(server) {
    const {id,name,address,note,account,tools,login,is_web:isWeb} = server;
    const rows = tools.map(tool => `<li><label class="settings-switch"><input type="checkbox" data-tool="${esc(tool.name)}" data-id="${id}" data-key="tool ${id} ${esc(tool.name)}"${tool.on ? ' checked' : ''}><span><code>${esc(tool.name)}</code> <span class="mcp-text">${esc([tool.description,tool.changes && 'changes data'].filter(Boolean).join(' · '))}</span></span></label></li>`).join('');
    return `<div class="mcp-details">
      <dl class="settings-facts"><dt>${isWeb ? 'Address' : 'Command'}</dt><dd>${esc(address)}</dd>${login ? `<dt>Login</dt><dd>${esc(account ?? 'Logged in')}</dd>` : ''}<dt>In a script</dt><dd><code>tools.${esc(name.replaceAll('-','_'))}.${esc((tools[0]?.name ?? 'name').replace(/\W/g,'_'))}(…)</code></dd></dl>
      <label class="settings-field"><span>What it is for. Agents read this line to know when to use the server.</span><input data-note="${id}" data-key="note ${id}" value="${esc(note)}" placeholder="Such as: tasks and projects of the team"></label>
      <label class="settings-field"><span>${isWeb ? 'Secret headers' : 'Secrets'}, one on each line, as NAME=value. They stay on this machine. A change connects again.</span><textarea data-secrets="${id}" data-key="secrets ${id}" rows="${Math.max(1,server.secrets.split('\n').length)}" spellcheck="false" placeholder="None">${esc(server.secrets)}</textarea></label>
      ${rows && `<ul class="mcp-tools" aria-label="Tools of ${esc(name)}">${rows}</ul>`}
      <div class="settings-actions">${login ? button('logout',id,'Log out',`Log out of ${name}`) : ''}${button('remove',id,'Remove',`Take ${name} out of the list`)}</div></div>`;
  }
  function row(server) {
    const {id,name,on,state,reason} = server,isOpen = opened.has(id);
    return `<li class="is-${state}"><div class="mcp-row"><input type="checkbox" data-server="${id}" data-key="on ${id}" aria-label="${esc(name)}" title="${on ? 'Turn off' : 'Turn on'}"${on ? ' checked' : ''}>
      <button type="button" class="mcp-name" data-do="open" data-id="${id}" data-key="open ${id}" aria-expanded="${isOpen}" title="${isOpen ? 'Close' : 'Show the tools and the address'}"><span>${esc(name)}</span>${chevron()}</button>
      <span class="mcp-state" role="status">${stateOf(server)}</span>${actionOf(server)}</div>
      ${reason ? `<p class="settings-error" role="alert">${esc(reason)}</p>` : ''}${isOpen ? details(server) : ''}</li>`;
  }
  let shown = '';
  function paint() {
    const here = agents(),isAble = !here.length || here.some(({codemode}) => codemode),state = servers.state(),isHere = isAble && state === 'here';
    const names = here.filter(({id,codemode}) => codemode && source.settings()?.codemode_agents?.includes(id)).map(({name}) => name);
    problem.textContent = !isAble ? 'No agent on this machine can work with scripts. They need Linux or WSL.'
      : {old:'This needs a newer Circus Core.',failed:`Circus Core did not answer: ${servers.error()}`}[state] ?? '';
    problem.hidden = !problem.textContent;
    who.hidden = add.box.hidden = !isHere;
    who.innerHTML = names.length ? `Now: ${names.map(esc).join(', ')}. <button type="button" class="minibtn" data-do="tools" title="Open Settings → Tools">Tools…</button>`
      : 'No agent works with scripts now, so nobody uses this list. <button type="button" class="minibtn" data-do="tools" title="Open Settings → Tools">Turn it on in Tools…</button>';
    add.paint();
    const html = servers.all().map(row).join('');
    empty.hidden = !isHere || !!html;
    if (html === shown) return;
    const active = list.contains(document.activeElement) ? document.activeElement : undefined,{key} = active?.dataset ?? {},typed = active?.matches('.settings-field *') ? active.value : undefined;
    list.innerHTML = shown = html;
    if (!active) return;
    // A button such as Log in goes away with its press: the focus stays in the row.
    const next = list.querySelector(`[data-key="${CSS.escape(key)}"]`) ?? list.querySelector(`[data-key="open ${active.dataset.id}"]`);
    if (typed !== undefined && next?.matches('.settings-field *')) next.value = typed;
    next?.focus({preventScroll:true});
  }
  const acts = {
    async undo() {
      const id = undo;
      removed.textContent = '';
      await tried(servers.restore(id));
      list.querySelector(`[data-key="open ${id}"]`)?.focus();
    },
    tools:openTools,...Object.fromEntries(['login','cancel','retry','logout'].map(what => [what,id => tried(servers[what](id))])),
    open(id) { opened.has(id) ? opened.delete(id) : opened.add(id); paint(); },
    async remove(id) {
      const {name} = servers.find(id);
      try { await servers.remove(id); } catch (error) { return toast(error.message); }
      removed.innerHTML = `${esc(name)} is out of the list. <button type="button" class="minibtn" data-do="undo" title="Put ${esc(name)} back">Undo</button>`;
      undo = id;
      removed.querySelector('button').focus();
    }
  };
  box.addEventListener('click',({target}) => {
    const pressed = target.closest('[data-do]');
    if (pressed) acts[pressed.dataset.do]?.(pressed.dataset.id);
  });
  list.addEventListener('change',({target}) => {
    const {server,tool,id,note,secrets} = target.dataset;
    if (server) tried(servers.turn(server,target.checked));
    else if (tool) tried(servers.turnTool(id,tool,target.checked));
    else if (note) tried(servers.note(note,target.value.trim()));
    else if (secrets) tried(servers.keep(secrets,target.value.trim()));
  });
  return {id:'mcp',group:'Chat',name:'MCP servers',icon:'Link multiple',box,paint,known:() => true,shown() { removed.textContent = ''; servers.look(); }};
};
