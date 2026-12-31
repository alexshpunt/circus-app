// The clowns: agents that stay. Each one is an ordinary chat with a record in Circus Core, in a panel above the projects.
const clownFaces = require('clowns/face');
const LIST_WAIT_MS = 2000,FACES = 6;
const clownBox = $('#clowns');
let clowns,clownAgents,isRepaired = false;
const isClown = item => !!item.clown;
const everyClown = () => descendants(state.root).filter(item => isClown(item) && !item.gone);
const clownsInPanel = () => state.root.children.filter(item => isClown(item) && !item.parked && !item.gone);

const clownsRow = () => ({id:'clowns:',type:'history',name:'Clowns',parent:state.root,opens:'clownsFolded'});
function drawClowns() {
  const shown = clownsInPanel(),open = !state.root.clownsFolded,scroll = clownBox.querySelector('.children')?.scrollTop ?? 0;
  const create = clowns?.isHere() ? action('clown','New clown') : '';
  clownBox.hidden = !shown.length;
  clownBox.innerHTML = !shown.length ? '' : `<div class="entry"><div class="row history" data-id="clowns:">
    ${primary(actionIcon('clown')+text('name','Clowns')+chevron(),'Show or hide the clowns',`aria-expanded="${open}"`)}${create}</div>
    ${open ? `<div class="children">${shown.map(entry).join('')}</div>` : ''}</div>`;
  if (open && shown.length) clownBox.querySelector('.children').scrollTop = scroll;
  // The panel has the button. Without a clown there is no panel, so the button stands with the others.
  const button = head.querySelector('[data-action=clown]');
  if (shown.length || !create) button?.remove();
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
function startClowns(agents) {
  const link = shell.agents?.on(),sample = link ? undefined : require('clowns/samples')({changed:() => readRoutines(),
    tell:(clown, result) => tellRoutines({clown,result})}),ask = link ? request => link.list(request) : sample?.ask;
  clownAgents = agents;
  clowns = require('clowns/client')({ask,rows:clownRows,show:showClownLook,
    isChosen:icon => !clownFaces.isFace(icon),changed() {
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
    await clowns.read().then(repairClowns).catch(error => {if (error.status) console.error('The clowns were not read:',error)});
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
  showDialog('New clown',`<label>Name<input type="text" id="new-name" autofocus autocomplete="off" maxlength="80"></label>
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

/** The menu of a clown: that of its chat, without what would take it out of its panel or end what makes it stay. */
function clownMenu(item, rows) {
  const own = rows.filter(({name}) => !['Hide','Sleep','Fork','Reset to Default Name'].includes(name));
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
  const work = workText(item),what = workOf(item) ? 'it' : `<strong>${esc(item.name)}</strong>`;
  ask({item,label:'Delete clown',yes:'Delete',run:unlessNewWork(item,askToDeleteClown,() => deleteChat(item)),
    text:`${work && work+' '}Delete ${what} with its chat${routinesOf(item).length ? ' and its routines' : ''}? You can restore the chat in Settings → History. The folder with its notes stays: ${esc(item.path)}`});
}
