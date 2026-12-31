// The clowns: agents that stay. Each one is an ordinary chat with a record in Circus Core, in a panel above the projects.
const clownFaces = require('clowns/face');
const builtInClowns = require('clowns/built-in');
const LIST_WAIT_MS = 2000,FACES = 6,DELETED_CLOWNS = 'circus.deleted-clowns';
const clownBox = $('#clowns');
let clowns,clownAgents,isRepaired = false;
const isClown = item => !!item.clown;
const everyClown = () => descendants(state.root).filter(item => isClown(item) && !item.gone);
const clownsInPanel = () => state.root.children.filter(item => isClown(item) && !item.parked && !item.gone);

// The panel has the element of a project, but it is no place: nothing moves into it, and it has no menu.
const clownsRow = () => ({id:'clowns:',type:'history',name:'Clowns',about:'Show or hide the clowns',parent:state.root,children:clownsInPanel(),
  opens:'clownsFolded',expanded:!state.root.clownsFolded});
const isClownsRow = item => item.id === 'clowns:';
const createClownButton = () => clowns?.isHere() ? action('clown','New clown') : '';
function drawClowns() {
  const panel = clownsRow(),create = createClownButton(),isShown = panel.children.length > 0,scroll = clownBox.querySelector('.children')?.scrollTop ?? 0;
  clownBox.hidden = !isShown;
  clownBox.innerHTML = isShown ? entry(panel) : '';
  if (isShown && panel.expanded) clownBox.querySelector('.children').scrollTop = scroll;
  // The panel has the button. Without a clown there is no panel, so the button stands with the others.
  const button = head.querySelector('[data-action=clown]');
  if (isShown || !create) button?.remove();
  else if (!button) head.querySelector('.create').insertAdjacentHTML('afterbegin',create);
}

const lookOfRecord = ({icon,color}) => icon || color ? {appearance:{icon:icon ?? undefined,color:color ?? undefined}} : {};
function addClown(record) {
  const {id,name,folder,agent,archived} = record;
  // The row has the ID of the record, so two windows never add it twice.
  return attach(state.root,topic(name,folder,{id,clown:id,harness:agent,...lookOfRecord(record),parked:!!archived,awake:!archived,
    stored:storedChat({...record,harness:agent,named:true,clown:id,model:record.model ?? undefined,level:record.level ?? undefined,session:record.session ?? undefined})}));
}
const clownRows = () => everyClown().map(item => {
  const {session,model,level} = shell.placeOf(item),{icon,color} = item.appearance ?? {};
  return {id:item.clown,name:item.name,agent:item.harness ?? undefined,session,model,level,archived:!!item.parked,icon,color};
});
function showClownLook(id, look) {
  const item = everyClown().find(item => item.clown === id);
  lookOf(item).set(look);
  render();
  if (shell.ready(item.id)) shell.frame(item.id).contentWindow.demo.showLook();
}
/** A clown whose row got lost, such as when the window ended between the two, gets one. Rows of other windows come by the list. */
function repairClowns() {
  if (isRepaired || !clowns.isHere() || shell.agents && !isSharing()) return;
  isRepaired = true;
  const known = new Set(everyClown().map(({clown}) => clown)),lost = clowns.records().filter(({id}) => !known.has(id) && !get(id));
  if (!lost.length) return;
  operation('Find clowns');
  for (const record of lost) addClown(record);
  render();
}
const builtInOf = item => {
  const key = isClown(item) && clowns?.records().find(({id}) => id === item.clown)?.built_in;
  return key ? builtInClowns.find(clown => clown.key === key) : undefined;
};
let offering;
/** Each clown that comes with Circus gets its row once. After that its record stays, also when the user put it away. */
function offerBuiltIn() {
  offering ??= (async () => {
    const isNew = ({key}) => !clowns.records().some(record => record.built_in === key);
    for (const clown of builtInClowns.filter(isNew)) {
      // Without an agent there is nobody to play it. It comes when the user installed one.
      const agents = clownAgents.list(),agent = agents.find(({id}) => id === startOf(state.selected).harness) ?? agents[0];
      if (!agent || !clowns.isHere()) return;
      const record = await clowns.createBuiltIn(clown.key,aboutBuiltIn(clown,agent.id));
      if (!record) return;
      if (get(record.id)) continue;
      operation('New clown');
      addClown(record);
      render();
    }
  })().catch(error => {if (error.status) console.error('The clowns of Circus were not made:',error)}).finally(() => {offering = undefined});
  return offering;
}
const faceOfBuiltIn = ({color}, agent) => clownFaces.appearanceOf(agent,clownFaces.looks.find(look => look.color === color));
const aboutBuiltIn = (clown, agent) => ({name:clown.name,task:clown.task,agent,...faceOfBuiltIn(clown,agent)});
/** The user put these away: [{record, item, clown}]. A deleted one has no item. */
const clownsAway = () => clowns.records().filter(({built_in}) => built_in).map(record => ({record,item:get(record.id),clown:builtInClowns.find(({key}) => key === record.built_in)}))
  .filter(({item,clown}) => clown && (!item || item.parked || item.gone));
function bringBack({record,item}) {
  delete state.root.clownsFolded;
  if (item && !item.gone) {
    restoreChat(item.id);
    return selectTopic(item);
  }
  operation('New clown');
  selectTopic(addClown({...record,archived:false}));
}
// A page in a sandbox has no storage.
const deletedClowns = {
  read() {
    try {return JSON.parse(localStorage.getItem(DELETED_CLOWNS)) ?? []} catch {return []}
  },
  write(ids) {
    try {ids.length ? localStorage.setItem(DELETED_CLOWNS,JSON.stringify(ids)) : localStorage.removeItem(DELETED_CLOWNS)} catch {}
  }
};
function startClowns(agents) {
  const link = shell.agents?.on(),sample = link ? undefined : require('clowns/samples')({changed:() => readRoutines(),
    tell:(clown, result) => tellRoutines({clown,result})}),ask = link ? request => link.list(request) : sample?.ask;
  clownAgents = agents;
  clowns = require('clowns/client')({ask,rows:clownRows,show:showClownLook,
    isChosen:icon => !clownFaces.isFace(icon),deleted:deletedClowns,changed() {
      render();
      tellRoutines({});
    },fault:(...words) => console.error(...words)});
  watchRows = clowns.tell;
  startRoutines(ask,sample?.historyOf);
  let retry;
  async function read() {
    clearTimeout(retry);
    // The rows of this window are right only after the list came.
    if (link && !isSharing()) {
      retry = setTimeout(read,LIST_WAIT_MS);
      return;
    }
    // Circus Core is not there. It tells when it comes back.
    await clowns.read().then(repairClowns).then(offerBuiltIn).catch(error => {if (error.status) console.error('The clowns were not read:',error)});
    await readRoutines();
  }
  link?.watchWork(topic => {
    if (!topic || topic === 'clowns') read();
    else if (topic === 'routines') readRoutines();
  });
  read();
}

const FIRST_WORDS = 'Introduce yourself in a few words.';
function createClown() {
  let faces = clownFaces.deal(FACES),chosen = 0,isWaiting = false;
  const agents = clownAgents.list(),last = startOf(state.selected);
  const first = agents.find(({id}) => id === last.harness) ?? agents[0];
  let agent = first.id;
  const faceRow = () => faces.map((look,n) => `<label title="${look.color}"><input type="radio" name="clown-face" value="${n}" ${n === chosen ? 'checked' : ''} aria-label="${look.color} clown">
    <img alt="" draggable="false" src="${clownFaces.appearanceOf(agent,look).icon}"></label>`).join('');
  const away = clownsAway();
  const awayRows = away.map(({record,clown},n) => `<div class="clown-away"><img alt="" draggable="false" src="${esc(record.icon ?? faceOfBuiltIn(clown,record.agent).icon)}">
    <span class="lines"><span>${esc(record.name)}</span><small>${esc(clown.about)}</small></span><button type="button" class="clown-button" data-away="${n}" value="back">Bring Back</button></div>`).join('');
  showDialog('New clown',`${awayRows}<label>Name<input type="text" id="new-name" autofocus autocomplete="off" maxlength="80"></label>
    <div class="clown-look"><div class="clown-faces" role="radiogroup" aria-label="Look">${faceRow()}</div>
      <button type="button" class="clown-button" id="other-faces" value="faces" title="Show other hats and colors">Other colors</button></div>
    <div class="clown-agents" role="radiogroup" aria-label="Agent">${agents.map(({id,name}) => `<label><input type="radio" name="clown-agent" value="${id}" ${id === agent ? 'checked' : ''}>
      ${harnessIcon(id)}<span>${esc(name)}</span></label>`).join('')}</div>
    ${clownChoiceHtml()}
    <label class="clown-task"><span>Task <small>optional</small></span><textarea id="new-task" rows="3" placeholder="Look after my notes and remind me of what I promised"></textarea></label>
    ${formEnd('Create')}`,async pressed => {
    if (pressed || isWaiting) return;
    const name = $('#new-name').value.trim(),task = $('#new-task').value.trim(),fault = !name ? 'Enter a name.'
      : everyClown().some(clown => clown.name.toLowerCase() === name.toLowerCase()) ? 'A clown with this name is here already.' : '';
    if (fault) {
      $('#validation').textContent = fault;
      return $('#new-name').focus();
    }
    const {model,level} = choice.get(),look = clownFaces.appearanceOf(agent,faces[$('[name=clown-face]:checked').value]);
    isWaiting = true;
    try {
      const record = await clowns.create({name,agent,...look,...(task && {task}),...(model && {model}),...(level && {level})});
      dialog.close();
      operation('New clown');
      delete state.root.clownsFolded;
      const clown = addClown(record);
      selectTopic(clown);
      // An agent keeps no session without a message, so a clown without a task says who it is.
      inChat(clown,demo => demo.begin(task || FIRST_WORDS));
    } catch (error) {
      isWaiting = false;
      $('#validation').textContent = `The clown was not created: ${error.message}`;
    }
  });
  for (const button of dialog.querySelectorAll('[data-away]')) button.onclick = event => {
    event.stopPropagation();
    dialog.close();
    bringBack(away[button.dataset.away]);
  };
  const choice = connectClownChoice(clownAgents);
  choice.set({agent,...(last.harness === agent && {model:last.model || undefined,level:last.level || undefined})});
  function drawFaces() {
    chosen = +$('[name=clown-face]:checked').value;
    $('.clown-faces').innerHTML = faceRow();
  }
  $('#new-name').oninput = () => {$('#validation').textContent = ''};
  $('.clown-agents').onchange = event => {
    agent = event.target.value;
    // The models of another agent are not the same.
    choice.set({agent});
    drawFaces();
  };
  $('#other-faces').onclick = event => {
    event.stopPropagation();
    faces = clownFaces.deal(FACES);
    drawFaces();
  };
}
function recolorClown(item) {
  const next = clownFaces.deal(2).find(({color}) => color !== item.appearance?.color);
  showClownLook(item.clown,clownFaces.appearanceOf(item.harness,next));
}

/** The user cannot delete a clown that comes with Circus. */
const withoutDelete = rows => rows.filter(({name}) => name !== 'Delete').filter((row,n,rest) => row.name || row.head || n < rest.length - 1);
/** The menu of a clown: that of its chat, without what would take it out of its panel or end what makes it stay. */
function clownMenu(item, rows) {
  let own = rows.filter(({name}) => !['Hide','Sleep','Fork','Reset to Default Name'].includes(name));
  if (builtInOf(item)) {
    // It comes with Circus, so the user can only put it away.
    own = withoutDelete(own);
    if (!own.some(({name}) => name === 'Archive')) own.push({},{name:'Archive',icon:actionIcon('archive'),run:() => closeChat(item)});
  }
  own.splice(1,0,{name:'Routines',icon:actionIcon('timer'),run:() => showRoutines(item)});
  for (const row of own) if (row.name === 'Archive' && activeRoutines(item)) row.run = () => askToArchiveClown(item);
  own.splice(own.findIndex(({name}) => name === 'Change Icon') + 1,0,{name:'New Clown Colors',icon:actionIcon('palette'),run:() => recolorClown(item)});
  return own;
}
function askToArchiveClown(item) {
  const work = workText(item),count = activeRoutines(item);
  ask({item,label:'Archive clown',yes:work ? 'Stop and archive' : 'Archive',run:unlessNewWork(item,askToArchiveClown,() => archiveChat(item)),
    text:`${work && work+' '}Archive <strong>${esc(item.name)}</strong>? ${count === 1 ? 'Its routine does' : `Its ${count} routines do`} not start until you restore it.`});
}
function askToDeleteClown(item) {
  if (builtInOf(item)) return item.parked || closeChat(item);
  const work = workText(item),what = workOf(item) ? 'it' : `<strong>${esc(item.name)}</strong>`;
  ask({item,label:'Delete clown',yes:'Delete',run:unlessNewWork(item,askToDeleteClown,() => deleteChat(item)),
    text:`${work && work+' '}Delete ${what} with its chat${routinesOf(item).length ? ' and its routines' : ''}? You can restore the chat in Settings → History. The folder with its notes stays: ${esc(item.path)}`});
}
