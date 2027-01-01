// The clowns: agents that stay. Each one is an ordinary chat with a record in Circus Core. It stands in a panel above the
// projects and is no part of one. Its record can bind it to a project: it works there and stays when the project goes.
const clownFaces = require('clowns/face');
const builtInClowns = require('clowns/built-in');
const LIST_WAIT_MS = 2000,FACES = 6,DELETED_CLOWNS = 'circus.deleted-clowns';
const clownBox = $('#clowns');
let clowns,clownAgents,isRepaired = false;
const isClown = item => !!item.clown;
const everyClown = () => descendants(state.root).filter(item => isClown(item) && !item.gone);
/** A clown in the archive has its row there, as each other chat. */
const staysInPanel = item => isClown(item) && !item.parked && !isHidden(item);
/** It, or the clown that it helps, stands in the panel. */
const isInPanel = item => [item,...ancestors(item)].some(staysInPanel);
/** A clown has no other place to move to. */
const isFixed = isClown;
/** The project to which the clown of this chat, or of a chat that it helps, is bound, if this window has it. */
function boundProjectOf(item) {
  const clown = [item,...ancestors(item)].find(isClown),id = clown && clowns?.records().find(record => record.id === clown.clown)?.project;
  return id ? descendants(state.root).find(place => place.type === 'group' && coreIdOf(place.id) === id) : undefined;
}
/** The project of a clown, beside its name in the panel. */
function placeLabel(item) {
  const project = staysInPanel(item) && boundProjectOf(item);
  return project ? text('of',project.name) : '';
}
const clownsInPanel = () => everyClown().filter(staysInPanel);

// The panel has the element of a project, but it is no place: nothing moves into it, and it has no menu.
const clownsRow = () => ({id:'clowns:',type:'history',name:'Clowns',about:'Show or hide the clowns',parent:state.root,children:clownsInPanel(),
  opens:'clownsFolded',expanded:!state.root.clownsFolded});
const isClownsRow = item => item.id === 'clowns:';
const createClownButton = () => clowns?.canCreate() ? action('clown','New clown') : '';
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
/** A clown of an agent has no look. All windows give it the same one. */
function withLook(record) {
  if (record.icon) return record;
  const looks = clownFaces.looks,sum = [...record.id].reduce((sum, letter) => sum + letter.charCodeAt(0),0);
  return {...record,...clownFaces.appearanceOf(record.agent,looks[sum % looks.length])};
}
function addClown(known) {
  const record = withLook({...known,folder:known.works_in ?? known.folder}),{id,name,folder,agent,archived} = record;
  // The row has the ID of the record, so two windows never add it twice.
  return attach(state.root,topic(name,folder,{id,clown:id,harness:agent,...lookOfRecord(record),parked:!!archived,awake:!archived,
    stored:storedChat({...record,harness:agent,named:true,clown:id,model:record.model ?? undefined,level:record.level ?? undefined,session:record.session ?? undefined,
      former:record.former?.map(({agent,session}) => ({harness:agent,session}))})}));
}
const clownRows = () => everyClown().map(item => {
  const {session,former,model,level} = shell.placeOf(item),{icon,color} = item.appearance ?? {};
  return {id:item.clown,name:item.name,agent:item.harness ?? undefined,session:session ?? (former?.length ? null : undefined),
    former:former?.map(({harness,session}) => ({agent:harness,session})),model,level,archived:!!item.parked,icon,color};
});
/**
 * The clown goes on with another agent in the same chat. The next message begins a session of its own, and Circus Core gives it what
 * the agents before talked about. Their sessions stay above in the chat.
 */
function changeAgent(item, harness) {
  if (!isClown(item) || item.harness === harness) return;
  const place = shell.placeOf(item),{session,former = [],model,level} = place,{color,icon} = item.appearance ?? {};
  operation('Change agent');
  if (shell.agents) {
    const sessions = session ? [...former,{harness:item.harness,session,model,level}] : former;
    // The user came back before the other agent got a message.
    const old = !session && former.at(-1)?.harness === harness ? former.at(-1) : undefined,start = startOf(item);
    const last = old ?? sessions.findLast(one => one.harness === harness) ?? (start.harness === harness ? start : {});
    // What stands in the chat stays also when the old agent does not end.
    shell.sleep(item).catch(error => console.warn('The former agent did not end:',error));
    Object.assign(item,{harness,awake:true});
    openAgain(item,storedChat({...place,name:item.name,harness,clown:item.clown,model:last.model,level:last.level,choice:undefined,
      session:old?.session,former:old ? former.slice(0,-1) : sessions}));
  } else item.harness = harness;
  const clown = get(item.id);
  // The face has the mark of its agent.
  if (clownFaces.isFace(icon ?? '')) lookOf(clown).set(clownFaces.appearanceOf(harness,clownFaces.looks.find(look => look.color === color) ?? clownFaces.looks[0]));
  render();
}
function showClownLook(id, look) {
  const item = everyClown().find(item => item.clown === id);
  lookOf(item).set(look);
  render();
  if (shell.ready(item.id)) shell.frame(item.id).contentWindow.demo.showLook();
}
/**
 * A clown without a row gets one: at the start each one, such as when the window ended between the two, and later the ones that
 * agents made. fresh: the records that this window did not know. Rows of other windows come by the list.
 */
function repairClowns(fresh) {
  if (!clowns.isHere() || shell.agents && !isSharing()) return;
  if (isRepaired) addClownsOfAgents(fresh);
  else {
    isRepaired = true;
    addLostClowns();
  }
  takeOutOfProjects();
}
function addLostClowns() {
  const known = new Set(everyClown().map(({clown}) => clown)),lost = clowns.records().filter(({id}) => !known.has(id) && !get(id));
  if (!lost.length) return;
  operation('Find clowns');
  for (const record of lost) {
    // The window ended between the record and the row of a chat that became a clown.
    const chat = chatOfRecord(record);
    if (chat) becomeClown(chat,record);
    else addClown(record);
  }
  render();
}
/** An earlier version left a clown in a project. */
function takeOutOfProjects() {
  const inside = everyClown().filter(item => item.parent !== state.root && !ownerOf(item));
  if (!inside.length) return;
  operation('Move');
  inside.forEach(takeOutOfProject);
  render();
}
/** A project that goes leaves the clowns that are bound to it. What it closed to other agents stays closed. */
function unbindClowns(project) {
  for (const place of [project,...descendants(project).filter(item => item.type === 'group')]) {
    clowns?.unbind(coreIdOf(place.id),[place,...ancestors(place)].some(around => around.private));
  }
}
/** The project does not hold it, so the project can go without it. moveItem() moves no clown. */
function takeOutOfProject(item) {
  const from = item.parent;
  if (from === state.root) return;
  from.children.splice(from.children.indexOf(item),1);
  attach(state.root,item);
}
/** The chat that has the session of this record and is no clown yet. */
const chatOfRecord = ({agent,session}) => {
  const chat = session && withSession({agent,session});
  return chat && !isClown(chat) && shell.sessionOf(chat)?.session === session ? chat : undefined;
};
function addClownsOfAgents(fresh) {
  // An agent makes only clowns that are bound to a project. A chat that another window made a clown has its row, and the
  // list brings the rest of it.
  const lost = fresh.filter(record => record.project && !get(record.id) && !everyClown().some(({clown}) => clown === record.id)
    && !chatOfRecord(record));
  if (!lost.length) return;
  // No state: only the name of a step for Undo, as after a clown of the user.
  operation('New clown');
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
    let fresh;
    try {
      fresh = await clowns.read();
    } catch (error) {
      if (error.status) console.error('The clowns were not read:',error);
      // Circus Core restarts, such as after an update. Not each start of it tells the window.
      clearTimeout(retry);
      retry = setTimeout(read,LIST_WAIT_MS);
      return;
    }
    repairClowns(fresh);
    await offerBuiltIn();
    await readRoutines();
  }
  link?.watchWork(topic => {
    if (!topic || topic === 'clowns') read();
    else if (topic === 'routines') readRoutines();
  });
  read();
}

const FIRST_WORDS = 'Introduce yourself in a few words.';
const nameFault = name => !name ? 'Enter a name.'
  : everyClown().some(clown => clown.name.toLowerCase() === name.toLowerCase()) ? 'A clown with this name is here already.' : '';
/** The faces that a new clown can have, with the mark of its agent. connect() and setAgent() work once the dialog shows html. */
function lookPicker(agent) {
  let faces = clownFaces.deal(FACES),chosen = 0;
  const row = () => faces.map((look,n) => `<label title="${look.color}"><input type="radio" name="clown-face" value="${n}" ${n === chosen ? 'checked' : ''} aria-label="${look.color} clown">
    ${clownFaces.iconHtml(agent,undefined,look.color)}</label>`).join('');
  const draw = () => {
    chosen = +$('[name=clown-face]:checked').value;
    $('.clown-faces').innerHTML = row();
  };
  return {html:`<div class="clown-look"><div class="clown-faces" role="radiogroup" aria-label="Look">${row()}</div>
      <button type="button" class="clown-button" id="other-faces" value="faces" title="Show other hats and colors">Other colors</button></div>`,
    get:() => clownFaces.appearanceOf(agent,faces[$('[name=clown-face]:checked').value]),
    setAgent(next) {
      agent = next;
      draw();
    },
    connect() {
      $('#other-faces').onclick = event => {
        event.stopPropagation();
        faces = clownFaces.deal(FACES);
        draw();
      };
    }};
}
/** project: the project to which New Clown of it binds the clown. */
function createClown(project) {
  const isAbove = !project;
  let isWaiting = false;
  const agents = clownAgents.list(),last = startOf(state.selected);
  const first = agents.find(({id}) => id === last.harness) ?? agents[0];
  let agent = first.id;
  const picker = lookPicker(agent);
  const away = isAbove ? clownsAway() : [];
  const awayRows = away.map(({record,clown},n) => `<div class="clown-away">${chatIcon({clown,harness:record.agent,appearance:record.icon ? record : faceOfBuiltIn(clown,record.agent)})}
    <span class="lines"><span>${esc(record.name)}</span><small>${esc(clown.about)}</small></span><button type="button" class="clown-button" data-away="${n}" value="back">Bring Back</button></div>`).join('');
  showDialog(creationLabel('New clown',project ?? state.root),`${awayRows}<label>Name<input type="text" id="new-name" autofocus autocomplete="off" maxlength="80"></label>
    ${picker.html}
    <div class="clown-agents" role="radiogroup" aria-label="Agent">${agents.map(({id,name}) => `<label><input type="radio" name="clown-agent" value="${id}" ${id === agent ? 'checked' : ''}>
      ${harnessIcon(id)}<span>${esc(name)}</span></label>`).join('')}</div>
    ${clownChoiceHtml()}
    <label class="clown-task"><span>Task <small>optional</small></span><textarea id="new-task" rows="3" placeholder="Look after my notes and remind me of what I promised"></textarea></label>
    ${formEnd('Create')}`,async pressed => {
    if (pressed || isWaiting) return;
    const name = $('#new-name').value.trim(),task = $('#new-task').value.trim(),fault = nameFault(name);
    if (fault) {
      $('#validation').textContent = fault;
      return $('#new-name').focus();
    }
    const {model,level} = choice.get(),look = picker.get();
    isWaiting = true;
    try {
      const record = await clowns.create({name,agent,...look,...(task && {task}),...(model && {model}),...(level && {level}),
        ...(!isAbove && {project:coreIdOf(project.id),works_in:folderForClown(project)})});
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
  $('#new-name').oninput = () => {$('#validation').textContent = ''};
  $('.clown-agents').onchange = event => {
    agent = event.target.value;
    // The models of another agent are not the same.
    choice.set({agent});
    picker.setAgent(agent);
  };
  picker.connect();
}
/**
 * The chat of an agent becomes the chat of this clown. Its agent, its session and its history stay. Circus Core tells the
 * agent that it is a clown with the next message.
 */
function becomeClown(item, record) {
  delete item.hidden;
  Object.assign(item,{name:record.name,clown:record.id});
  lookOf(item).set(lookOfRecord(record).appearance ?? {});
  if (shell.agents) openAgain(item,storedChat({...shell.placeOf(item),name:record.name,harness:item.harness,clown:record.id,named:true}));
}
/** The user keeps the agent of a chat as a clown. */
function makeClown(item) {
  const picker = lookPicker(item.harness);
  // The chat leaves its project, and the clown is bound to it. What was closed to other agents stays closed without it.
  const isPrivate = ancestors(item).some(place => place.private),project = projectOf(item);
  const isBound = project !== state.root && !isFarProject(project) && clowns.hasProjects();
  let isWaiting = false;
  showDialog('Make clown',`<label>Name<input type="text" id="new-name" autofocus autocomplete="off" maxlength="80" value="${esc(item.name)}"></label>
    ${picker.html}
    ${formEnd('Make Clown')}`,async pressed => {
    if (pressed || isWaiting) return;
    const name = $('#new-name').value.trim(),fault = nameFault(name);
    if (fault) {
      $('#validation').textContent = fault;
      return $('#new-name').focus();
    }
    const {folder,model,level,session} = shell.placeOf(item);
    isWaiting = true;
    try {
      const record = await clowns.create({name,agent:item.harness,...picker.get(),works_in:folder,...(session && {session}),
        ...(model && {model}),...(level && {level}),...(isPrivate && {private:true}),
        ...(isBound && {project:coreIdOf(project.id)})});
      dialog.close();
      operation('Make clown');
      delete state.root.clownsFolded;
      // The process of the agent ends. The next one also gets the home of the clown as a folder of its own.
      if (shell.agents) {
        shell.sleep(item).catch(error => console.warn('The agent did not end:',error));
        item.awake = true;
      }
      becomeClown(item,record);
      takeOutOfProject(item);
      render();
    } catch (error) {
      isWaiting = false;
      $('#validation').textContent = `The clown was not made: ${error.message}`;
    }
  });
  $('#new-name').oninput = () => {$('#validation').textContent = ''};
  $('#new-name').select();
  picker.connect();
}
/**
 * The row in the menu of a chat. A helper belongs to its chat, and a clown works only on this computer. While the agent works, its
 * process cannot end.
 */
const makeClownRow = item => {
  if (!clowns?.canCreate() || isClown(item) || ownerOf(item) || !item.harness || item.parked) return [];
  const session = shell.sessionOf(item),isFar = !!session?.machine;
  return [{name:'Make Clown',icon:actionIcon('clown'),off:isFar || !!busyWith(item) || !!item.launching || !!shell.agents && !session,
    title:isFar ? 'A clown works only on this computer' : 'Keep this agent as a clown, with its chat',run:() => makeClown(item)}];
}
/** The list names the machine of a project, also this computer, which only the window knows. */
const isFarProject = project => !!(shell.agents ? shell.agents.machineOf(machineOf(project)) : machineOf(project));
const folderForClown = project => project.path || automaticFolder(project);
/** The row in the menu of a project. */
const newClownRow = project => clowns?.hasProjects() && !project.parked ? [{name:'New Clown',icon:actionIcon('clown'),off:isFarProject(project) || !clownAgents.list().length,
  title:isFarProject(project) ? 'A clown works only on this computer' : 'A clown that works in this project, by a schedule too',run:() => createClown(project)}] : [];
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
    text:`${work && work+' '}Delete ${what} with its chat${routinesOf(item).length ? ' and its routines' : ''}? You can restore the chat in Settings → History. The folder with its notes stays: ${esc(clowns.records().find(({id}) => id === item.clown)?.folder ?? item.path)}`});
}
