// Above the list of servers: a form for a new one, and the servers that the agents already have.
const COMMON_PARTS = ['mcp','www','api','com','app','dev','io','org','net'];
const RUNNERS = /^(npx|uvx|node|docker|run|-.*)$/;

/** The name in https://mcp.example.com/mcp is example. */
function nameFromUrl(address) {
  const host = address.replace(/^https?:\/\//,'').split(/[/:?]/)[0];
  return host.split('.').find(part => !COMMON_PARTS.includes(part)) ?? '';
}
/** The name in npx -y @scope/mcp-server-example@latest is example, and the one in npx @example/mcp too. */
function nameFromCommand(command) {
  const program = command.split(/\s+/).find(word => !RUNNERS.test(word)) ?? '';
  const parts = program.replace(/@[\w.]+$/,'').split('/').filter(part => part !== 'mcp');
  return parts.at(-1)?.replace(/^@|-?mcp-?|-?server-?/g,'') ?? '';
}
const nameFrom = address => /^https?:/.test(address) ? nameFromUrl(address) : nameFromCommand(address);

module.exports = function createAddServer({servers,names,harnessIcon,esc,added}) {
  const box = document.createElement('div');
  box.className = 'mcp-add';
  // ownName: the user typed the name, so the address does not change it.
  let open = '',shown,ownName = false;
  const choices = () => servers.found().map(({key,name,address,agents,is_there:isThere}) => `<li><label class="settings-switch"><input type="checkbox" name="server" value="${esc(key)}"${isThere ? ' disabled' : ''}>
    <span class="mcp-found"><span>${esc(name)}</span><span class="mcp-text">${isThere ? 'Already in the list' : esc(address)}</span></span>
    <span class="mcp-from" title="In the settings of ${agents.map(id => names[id]).join(' and ')}">${agents.map(id => `<span class="ico">${harnessIcon(id)}</span>`).join('')}</span></label></li>`).join('');
  const TITLES = {new:'New server',import:'Servers of the agents'};
  const FORMS = {
    new:() => `<form class="mcp-form" aria-label="${TITLES.new}" novalidate>
      <label class="settings-field"><span>Address or command</span><input name="address" autocomplete="off" spellcheck="false" placeholder="https://mcp.example.com/mcp or npx -y some-server"></label>
      <label class="settings-field"><span>Name in scripts</span><input name="name" autocomplete="off" spellcheck="false"></label>
      <label class="settings-field"><span>What it is for. Agents read this line to know when to use the server.</span><input name="note" autocomplete="off" placeholder="Such as: tasks and projects of the team"></label>
      <label class="settings-field"><span class="mcp-secrets">Secrets, if the server needs them: headers for an address, variables for a command. One on each line as NAME=value. They stay on this machine.</span><textarea name="secrets" rows="2" spellcheck="false" placeholder="API_KEY=…"></textarea></label>
      <p class="settings-error" role="alert"></p>
      <div class="settings-actions"><button type="button" class="minibtn" data-form="" title="Close without a new server (Esc)">Cancel</button><button class="mainbtn" title="Add this server and connect to it">Add</button></div></form>`,
    import:() => `<form class="mcp-form" aria-label="${TITLES.import}">
      <p>These servers are in the settings of your agents. Their logins stay there, so you log in here once more. Agents with scripts then use the server from this list and not their own copy.</p>
      <ul class="mcp-choices">${choices()}</ul>
      <p class="settings-error" role="alert"></p>
      <div class="settings-actions"><button type="button" class="minibtn" data-form="" title="Close without a change (Esc)">Cancel</button><button class="mainbtn" disabled title="Add the chosen servers">Add</button></div></form>`
  };
  function draw(name, focus) {
    const count = servers.found().filter(offer => !offer.is_there).length;
    // The actions of the list stand on the right of its heading. A form unfolds under the heading, above the list.
    const actions = name ? '' : `${count
      ? `<button type="button" class="minibtn" data-form="import" title="Take servers from the settings of Claude Code, Codex and OpenCode">Add from agents (${count})…</button>` : ''}<button type="button" class="minibtn" data-form="new" title="Add a server by its address or command">Add a server…</button>`;
    const html = `<div class="settings-head"><h3>Servers</h3>${actions}</div>${name ? `<div class="settings-card"><div class="settings-block">${FORMS[name]()}</div></div>` : ''}`;
    // The page draws again after each change of a server. The focus and the place of the page stay then.
    if (name === open && html === shown) return;
    open = name;
    ownName = false;
    box.innerHTML = shown = html;
    if (focus) {
      (box.querySelector('input:not(:disabled)') ?? box.querySelector('button')).focus();
      box.firstElementChild.scrollIntoView?.({block:'nearest'});
    }
  }
  box.addEventListener('click',({target}) => {
    const {form} = target.closest('button')?.dataset ?? {};
    if (form !== undefined) draw(form,true);
  });
  box.addEventListener('keydown',event => {
    if (event.key !== 'Escape' || !open) return;
    event.stopPropagation();
    draw('',true);
  });
  box.addEventListener('input',({target}) => {
    const {form} = target;
    if (open === 'import') {
      const count = form.querySelectorAll(':checked').length,button = form.querySelector('.mainbtn');
      button.disabled = !count;
      button.textContent = count > 1 ? `Add ${count} servers` : 'Add';
      return;
    }
    if (target.name === 'name') ownName = !!target.value;
    if (target.name === 'address' && !ownName) form.elements.name.value = nameFrom(target.value.trim());
    form.querySelector('.settings-error').textContent = '';
  });
  /** The form stays open with the reason until Circus Core has the servers. */
  async function send(form, work) {
    const button = form.querySelector('.mainbtn');
    button.disabled = true;
    try {
      const id = await work();
      draw('');
      added(id);
    } catch (error) {
      button.disabled = false;
      form.querySelector('.settings-error').textContent = error.message;
    }
  }
  box.addEventListener('submit',event => {
    event.preventDefault();
    const form = event.target;
    if (open === 'import') {
      const keys = [...form.querySelectorAll(':checked')].map(({value}) => value);
      if (keys.length) send(form,async () => (await servers.take(keys))[0]);
      return;
    }
    const value = name => form.elements[name].value.trim(),name = value('name');
    const wrong = !value('address') ? ['address','Enter the address or the command of the server.']
      : !/^[A-Za-z][\w-]*$/.test(name) ? ['name','The name needs letters, digits, - or _, and begins with a letter.']
      : servers.all().some(server => server.name === name) ? ['name',`The list already has a server with the name ${name}.`]
      : value('secrets').split('\n').some(line => line.trim() && !/^[\w-]+\s*=/.test(line.trim())) ? ['secrets','Write each secret as NAME=value.'] : undefined;
    if (wrong) {
      form.querySelector('.settings-error').textContent = wrong[1];
      return form.elements[wrong[0]].focus();
    }
    send(form,() => servers.add({name,address:value('address'),note:value('note'),secrets:value('secrets')}));
  });
  draw('');
  return {box,paint() { if (!open) draw(''); }};
};
