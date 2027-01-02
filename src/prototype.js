const bindings = require('shortcuts');
const {action} = bindings;
const cfg = host.config(window);
require('circus').mount(document.querySelector('.circus-stage'));
const restarting=require('clown-wait')('restarting');
document.querySelector('.compose-stack').before(restarting.view);
dockObserver.observe(restarting.view);
Object.assign(st,cfg.state);
const real=cfg.live?connectChat():null;
// The parts of the page start one after another, and the tasks come late.
let chatTasks,chatMemory;
const settingsSource=require('settings/source')(host);
const updates=require('updates/source')(host);
const passwords=require('passwords/source')(host);
transcription??=require('speech/source')(host,chatId);
const folderSource=require('folders/source')({
  host,nameOf:id=>MACHINES.find(machine=>machine.id===id)?.name??id,ofChats:machine=>window.demo.projects?.folders(machine)??[]
});
// A line for each: two branches meet only when both add one at the same place.
document.head.append(Object.assign(document.createElement('style'),{textContent:[
  require('speech/row-styles'),
  require('window-pages/styles'),
  require('settings/styles'),
  require('mcp/styles'),
  require('own-agents/styles'),
  require('agents/setup-styles'),
  require('chat-options').css,
  require('memory/chat-recall').css,
  require('export/index').css
].join('')}));
const extensionSwitches=require('extensions/switches')(host.agents);
// The rows of extensions in the menu of the chat and in that of a file.
const menuRows={chat:new Set(),file:new Set()};
// What extensions put into Artifacts of Files.
const shownFiles=new Set();
const fileFilters=require('files/filters')();
const windowPages=require('window-pages/index')({backIcon:ICONS.back,panel:()=>panels,shown(isOpen){markHome();chatLook.page?.(isOpen)},search:()=>chatLook.searchPage?.(),isFront:()=>chatLook.isFront?.()??true,focusChat:()=>draftEditor.focus(),closeMenus:()=>Pop.close()});
const {harnessIcon,nameOfHarness}=require('agents/icon');
const agentSource=require('settings/agents')({
  link:host.agents,folder:()=>st.folder,harnesses:()=>HARNESSES[st.machine],catalog:modelCatalog,levelsFor
});
const agentMenus=require('settings/agent-menus')({Pop,pickers:{model:modelPicker,level:levelPicker},agents:agentSource});
// Nothing in an app without the installation of agents.
const agentSetup=require('agents/setup-source')(host,cfg.agentSetup);
if(agentSetup?.scene)HARNESSES[st.machine]=HARNESSES['new-computer'];
const setupParts=agentSetup&&{source:agentSetup,icons:{agent:harnessIcon,done:require('action-icons')('done'),copy:textIcon('copy')},copyText:copy};
// All chats share their samples. In the sandbox of a review the parent is closed to the page, so it has its own.
const sampleShelf=window.frameElement?parent.runner:window;
// Nothing in the app.
const sampleMemory=()=>sampleShelf.sampleMemory??=require('memory/samples')(session=>({agent:'pi',session}));
const settingsStep=(...args)=>appSettings.step(...args);
// The fields that hold only text. They get the microphone and the buttons of extensions below.
const textFields=require('editor/text-fields')(),textField=textFields.add;
const memorySettings=require('memory/settings')({source:settingsSource,Pop,esc,toast,textField,
  // Another machine keeps the memory of its projects itself.
  projects:()=>demo.projects?.kept.all().filter(({machine})=>!host.agents?.machineOf(machine))??[],
  ask:()=>sampleMemory()?.ask??host.agents?.list,memory:()=>chatMemory,settingsStep});
const mcpSamples=!host.agents&&(sampleShelf.sampleMcp??=require('mcp/samples')({after:(ms,run)=>clock.after(run,ms)}));
const mcpServers=require('mcp/client')(mcpSamples||{
  ask:request=>host.agents.on('').list(request),watch:run=>host.agents.on('').watchWork(topic=>{if(!topic||topic==='mcp')run()}),
  // The login needs the browser that knows the user.
  openPage:url=>require('links/index').open(url,true)
});
mcpServers.watch(()=>appSettings.paint());
window.addEventListener('pagehide',mcpServers.stop);
const instructionSamples=!host.agents&&(sampleShelf.sampleInstructions??=require('instructions/samples')(session=>({agent:'pi',session})));
const instructions=require('instructions/client')(instructionSamples||{
  ask:request=>host.agents.on('').list(request),watch:run=>host.agents.on('').watchWork(topic=>{if(!topic||topic==='instructions')run()})
});
instructions.subscribe(()=>appSettings.paint());
window.addEventListener('pagehide',instructions.stop);
const instructionField={textField:field=>textField(field),esc,diffHtml,nameOf:chat=>(host.agents?demo.projects?.withSession(chat):demo.projects?.find(({name})=>name===chat.session))?.name};
const ownSamples=!host.agents&&(sampleShelf.sampleOwnAgents??=require('own-agents/samples')({after:(ms,run)=>clock.after(run,ms)}));
const ownAgents=require('own-agents/client')(ownSamples||{ask:request=>host.agents.on('').list(request)});
ownAgents.watch(()=>appSettings.paint());
const scriptAgents=()=>host.agents?.agents()??HARNESSES[st.machine].map(({id,name})=>({id,name,codemode:['claude','codex','opencode'].includes(id)}));
const tips=require('tips')();
const appSettings=require('settings/index')({
  pages:windowPages,Pop,harnessIcon,toast,known:()=>!!settingsSource.settings(),
  sections:[...(agentSetup?[require('settings/installed-agents')({...setupParts,own:{agents:ownAgents,working:id=>window.demo.projects?.working(id)??[],esc,settingsStep},page:agentSetup.options&&(id=>appSettings.enter('agent-'+id))})]:[]),require('settings/summaries')({source:settingsSource,agents:agentMenus,groupHtml:workGroupHtml,partHtml:workPartHtml,chevron,esc,toast,harnessIcon,textField}),
    require('settings/instructions')({client:instructions,...instructionField}),
    require('settings/codemode')({source:settingsSource,agents:scriptAgents,stepHtml:callHtml,harnessIcon,esc,toast}),
    require('mcp/settings')({servers:mcpServers,source:settingsSource,agents:scriptAgents,openTools:()=>appSettings.enter('codemode'),harnessIcon,esc,toast}),
    require('settings/history')({source:settingsSource,sidebar:()=>demo.projects,Pop,esc,toast,harnessIcon,trash:require('action-icons')('trash')}),memorySettings,
    require('settings/limits')({source:settingsSource,meterHtml:limitsSection.meterHtml,toast}),
    require('settings/extensions')({list:()=>extensions.list(),switches:extensionSwitches,esc,toast,icon:composerIcon,textIcon}),...(host.hasProjects?.(window)?[require('settings/clowns')(()=>demo.projects),require('settings/questions')(()=>demo.projects),require('settings/archive')(()=>demo.projects),require('settings/projects')({sidebar:()=>demo.projects,instructions,field:instructionField,readFile:instructionSamples?instructionSamples.readFile:require('instructions/project-file')(host),esc,toast,trash:require('action-icons')('trash')}),require('settings/helpers')(()=>demo.projects),require('settings/themes')({themes:()=>window.demo.themes,Pop,esc}),require('settings/notifications')(()=>demo.projects)]:[]),require('settings/shortcuts')(),require('settings/tips')({tips,textIcon}),...(host.exportFolder?[require('settings/export')({folder:host.exportFolder})]:[]),require('updates/settings')({updates})]
});
{
  const summaries=()=>JSON.stringify(settingsSource.settings()?.summaries.enabled);
  let shown=summaries();
  window.addEventListener('pagehide',updates.watch(appSettings.paint));
  extensionSwitches.watch(appSettings.paint);
  window.addEventListener('pagehide',settingsSource.watch(()=>{
    appSettings.paint();
    if(shown===(shown=summaries()))return;
    repaintSummaries();
  }));
}
if(cfg.synthetic && !cfg.state.model && !real)st.model=HH().models[0];
const examples = turns;
turns = real ? real.conversation.turns : cfg.history || [];
if(cfg.history?.[0]?.recorded)attachMetadata(turns.filter(t=>t.recorded));
let agentInstall=null;
let home = !turns.length && !cfg.real, connecting = false, fail = false, ask = false, disconnected = false, timer, attachment = '';
require('agents/icon').setAgents({harnesses:Object.values(HARNESSES).flat()});
const agentTurn=Object.assign(require('agents/turn')({
  chat:$('chat'),ask:$('ask'),textField,clock,agent:currentAgent,asleep:cfg.asleep,
  live:real&&{connecting:()=>real.connecting()&&!launch,answer:text=>real.answer(text),restart:()=>restart(),goOn:()=>real.goOn(),login:real.login},
  player:{
    turns:()=>turns,launching:()=>!!launch,running:()=>st.running,restarting:()=>disconnected,harness:()=>st.harness,
    time:()=>clock.date().toTimeString().slice(0,8),
    run(value){st.running=value},
    hold(){if(run!==undefined)heldRun=nextRun;cancelRun()},
    release(){const next=heldRun;heldRun=undefined;if(next)later(400,next);return !!next},
    drop(){heldRun=undefined},stop:turn=>finish(turn,true),
    play:playSteps,render:()=>render(),
    text:currentText,step:currentStep,follow:followColumns,
    // The time of a message is drawn once with its turn.
    repaint(){$('chat').lastElementChild.turn=null;render()},progress:renderProgress,focus:()=>draftEditor.focus(),typed:()=>host.changed(window),
    // Queued messages wait until the agent has the answer.
    close(turn){
      const queue=st.queue;
      st.queue=[];replayIndex=-1;heldRun=undefined;finish(turn);st.queue=queue;
    },
    send(text,marks,plan){
      if(home){home=false;if(!st.clown)cfg.title=unnamedSession();context()}
      send(text,undefined,undefined,marks,plan);
    }
  }
}),{agentOf:require('agents/state').agentOf});
const menu = (anchor,items,onPick,filter=false)=>{
  const desktop=!filter&&!!anchor.closest('.titlebar');
  Pop.open({anchor,width:320,items,onPick,filter,desktop});
};
const item = (name,run,key='',off=false)=>({name,run,key,off});
// The first line with words names the chat. The text of a message has a reference in the place of an attachment.
function nameFrom(message){
  const words=withoutFiles(nameRecordings(message)).replace(/!\[[^\]]*\]\(attachment:[^)]*\)/g,'').trim();
  // Whole characters, because half of an emoji does not go through to Circus Core.
  return [...words.split('\n')[0]].slice(0,60).join('')||'Attachment';
}
const chatName=require('chat-name');
const unnamedSession=()=>{
  if(!cfg.synthetic&&!real)return `Session ${cfg.id}`;
  const first=turns.find(turn=>!require('real/notices').hasOnlyNotices(turn));
  return first?.user?nameFrom(first.user):'New chat';
};
const LOOK_AT_BRANCH_MS=3000;
const gitBranch=real&&require('real/branch')({
  folder:()=>st.folder,isShown:()=>!document.hidden&&!!$('sessionInfo').offsetWidth,changed:()=>renderSessionInfo(),
  async ask(){
    const machine=host.agents.on(st.machine);
    await machine.opened;
    return machine.file('branch',{folder:st.folder});
  }
});
if(gitBranch){
  setInterval(gitBranch.look,LOOK_AT_BRANCH_MS);
  // A chat that comes to the front has a size again.
  new ResizeObserver(gitBranch.look).observe($('sessionInfo'));
}
if(real)require('extension-lines/index')({lines:real.extensionLines,below:$('location'),above:$('extensionLines'),pop:Pop,icon:composerIcon('extension'),cross:require('cross').cross,toast});
// The preview has no repository.
const sampleBranch=()=>!launch&&!disconnected&&st.folder.startsWith('~/dev/')&&'main';
function renderSessionInfo(){
  renderCaption();
  if(home)return;
  const turn=turns.at(-1);
  // No name for this computer. The path is whole, because two projects can have folders with the same name.
  const machine=MACHINES.find(m=>m.id===st.machine),device=machine.here??machine.name.split(' · ')[0];
  const items=[`<span class="path" title="${esc(st.folder)}"><bdi dir="ltr">${esc(st.folder)}</bdi></span>`];
  if(device)items.unshift(`<span class="device" title="Runs on ${esc(machine.name)}"><bdi>${esc(device)}</bdi></span>`);
  const branch=gitBranch?gitBranch.current():sampleBranch();
  if(branch)items.push(`<span class="branch" title="Git branch: ${esc(branch)}">${textIcon('branch')}<bdi>${esc(branch)}</bdi></span>`);
  $('sessionPath').innerHTML=items.join('<span class="separator" aria-hidden="true">·</span>');
  contextGauge();
  $('metrics').hidden=!st.running||!!compaction||disconnected||!!launch||!turn?.tta;
  // Sample telemetry, not measurements from a live agent.
  $('rateValue').textContent='27 t/s';
  $('ttaValue').textContent=(turn?.tta||'').replace('.',',')+'s';
}
$('metrics').onmouseenter=$('metrics').onfocus=()=>$('metrics').classList.remove('dismissed');
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&$('speedTip').offsetWidth){
    $('metrics').classList.add('dismissed');e.preventDefault();e.stopImmediatePropagation();
  }
},true);
function showConnection(){
  const machine=MACHINES.find(m=>m.id===st.machine);
  $('machine').innerHTML=textIcon('machine')+`<span>${esc(machine.name)}</span>`;
  $('folder').innerHTML=textIcon('folder')+'<span class="path">'+esc(cfg.synthetic&&!real&&st.folder==='~'?'Automatic':st.folder)+'</span>';
  $('agent').textContent=pickedAgent().name;
  phoneChoices?.paint();
}
const phoneChoices=require('phone/choices')({Pop,row:$('agent').parentElement,icon:textIcon,
  agent:{plates:{agent:$('agent'),model:$('modelChip'),level:$('levelChip')},agents:offeredAgents,agent:pickedAgent,changeAgent:h=>pickAgent(h),
    models:agent=>modelCatalog.list(agent),modelMenu,model:()=>picked().model,levelChoice},
  place:{machines:()=>MACHINES.map(m=>({...m,chosen:m.id===st.machine,run:()=>changeMachine(m)})),folder:()=>$('folder').textContent,
    folders:()=>pickFolder.rowsOf(folderChoice()),openSession:()=>$('openSession').click()}});
// A page beside the side panel can stand over a new chat, which has no panel of its own.
const isHome=()=>home&&!windowPages.isBeside()&&!require('panels/alone');
// A clown that comes with Circus says who it is before the first message, without its agent.
let watchesClown=false;
function showClownGreeting(){
  const projects=window.demo?.projects,clowns=projects?.clowns;
  if(!clowns)return;
  // Its record can come after the page, and the user can give it another name.
  if(!watchesClown){watchesClown=true;window.addEventListener('pagehide',clowns.watch(()=>{if(home)showClownGreeting()}))}
  const greeting=clowns.greeting(projects.id());
  if(!greeting)return;
  document.querySelector('.hello .greet').textContent=`Hi! I am ${cfg.title||greeting.name}.`;
  $('clownWords').textContent=greeting.text;
}
function markHome(){
  const {classList}=document.body;
  classList.toggle('home',isHome());
  classList.toggle('greets',home&&windowPages.keepsChat());
  // A clown stays in its folder, so there is no place to choose.
  classList.toggle('of-clown',home&&!!st.clown);
  if(home&&st.clown)showClownGreeting();
  agentInstall?.hint.paint(home);
}
function context(takesFocus=true){
  showConnection();
  markHome();
  renderComposer(); if(takesFocus)draftEditor.focus();
}
// st.from tells where the choices of an empty chat come from: the last launch ('last'), the user ('user')
// or the defaults.
function startWith(choice){
  if(!home||launch||st.clown||st.from==='user')return;
  Object.assign(st,choice);
  if(real)startRealWith(choice);
  showConnection();renderComposer();
}
function reportLaunch(){
  const {machine,folder,harness,model,level}=st;
  folderSource.use(machine,folder);
  host.launched(window,{machine,folder,harness,model,level,levels:real?.levels(),from:'last'});
}
const choices=new Map(), preference=new Map();
function remember(){
  const {harness,model,level}=picked();
  choices.set(harness,model);
  preference.set(harness+":"+model,level);
  // The app keeps those of a real agent for all windows, see models/recent.js.
  if(!real)recents.set(harness,recentModels());
}
// The last models of the agent. The current one is the first.
const recents=new Map();
function recentModels(){
  const {harness,model}=picked(),old=recents.get(harness)??modelCatalog.recent(pickedAgent());
  const offered=new Set(modelCatalog.list(pickedAgent()).map(({key})=>key));
  return [model,...old.filter(key=>key!==model)].filter(key=>offered.has(key)).slice(0,4);
}
function chooseModel(model,focus=true){
  st.from='user';
  const own=picked(),agent=pickedAgent(),next=levelsFor(agent,model);
  const preferred=preference.get(own.harness+":"+model)??own.level;
  own.model=model;
  own.level=next.includes(preferred)?preferred:defaultLevel(agent,model);
  if(real){
    real.choose('model',model);
    require('models/recent').use(own.harness,model);
  }
  remember();renderComposer();save();if(focus)$("modelChip").focus();
}
function chooseFolder(folder){
  st.folder=folder;st.from='user';
  context();
}
function configure(h){
  st.from='user';
  if(real){real.changeAgent(h.id);return showRealAgents()}
  remember();picked().harness=h.id;
  chooseModel(choices.get(h.id)??(h.models.includes(st.model)?st.model:h.models[0]));
  context();
}
function changeMachine(m){
  if(real)return chooseMachine(m);
  st.machine=m.id;st.folder=folderSource.recent(m.id)[0]??'~';
  configure(HARNESSES[m.id]?.find(h=>!h.missing)||HARNESSES['laptop-wsl'][0]);
}
$('machine').onclick=()=>menu($('machine'),MACHINES.map(m=>({...m,current:m.id===st.machine})),changeMachine);
const pickFolder=require('folders/index')({root:document.body,folders:folderSource});
const folderChoice=()=>{
  const automatic=cfg.synthetic&&!real;
  return {machine:st.machine,automatic:automatic&&'~',current:automatic&&st.folder==='~'?'':st.folder,choose:path=>chooseFolder(path||'~')};
};
$('folder').onclick=()=>pickFolder({at:$('folder'),button:$('folder'),...folderChoice()});
const pickAgent=h=>home?configure(h):changeAgent(h);
$('agent').onclick=()=>menu($('agent'),offeredAgents().map(h=>({...h,desc:'',current:h.id===picked().harness})),pickAgent);
// The agent gets the chat with the next message, so the user can still choose the former one again, see real/agent-change.js.
// sampleAgents: the agents in a chat of the samples, by the number of their first turn.
const sampleAgents=new Map();
function changeAgent(agent){
  if(agent.id===picked().harness)return;
  status('');
  if(real)real.changeAgent(agent.id);
  else{
    const {model,level}=st;
    delete st.next;
    if(agent.id!==st.harness){st.next={harness:st.harness,model,level};configure(agent)}
  }
  if(real)showRealAgents();
  context();save();
}
// The chosen agent of a sample takes the chat.
function takeNext(){
  if(!st.next)return;
  const {next}=st;
  delete st.next;
  sampleAgents.set(turns.length,next.harness);
  Object.assign(st,next);
  window.demo.projects?.changeAgent?.(next.harness);
}
// What a new chat takes from this one. The agent that the user chose for the next message is only for this chat.
function hereFor(){
  const {next,...here}=snapshot();
  return here;
}
// What the change of a real agent needs in the page. The row comes first: its change ends what waited for the list, and a save
// before it would tell the other windows the new session with the former agent.
function agentChanged(){
  window.demo.projects?.changeAgent?.(st.harness);
  save();
}
function agentNotMoved(name,error){
  const canLogIn=error.isLogin||require('real/login-needed').isLoginError(error),{harness}=picked();
  status(`${name} did not start: ${error.message.replace(/\.$/,'')}. Your message is in the field.`,
    canLogIn?[['Log in',()=>appSettings.open('agent-'+harness)]]:[]);
}
const agentName=id=>HARNESSES[st.machine].find(agent=>agent.id===id)?.name??id;
function paintAgentChip(){
  const isBusy=!home&&(st.running||!!launch||connecting);
  $('agent').disabled=isBusy;
  $('agent').title=isBusy?'You can choose another agent when this one is ready':'Agent';
}
// The menu has only the agents that are on the computer.
function offeredAgents(){return HARNESSES[st.machine].filter(({id,missing})=>!missing&&(!agentSetup?.knows(st.machine)||agentSetup.isThere(id)))}
$('attach').onclick=()=>draftEditor.addMenu();
// On the filled button the icon is a white line. The color set would bring a plate of its own.
const messageTools=require('editor/message-tools')({
  main:{row:$('messageTools'),insert:text=>draftEditor.insertText(text),attach:files=>draftEditor.insertFiles(files),canWrite:()=>!connecting&&!disconnected&&!speechMode},
  drawing:textIcon,changed:()=>renderComposer(),
});
const sessionSamples=!real&&require('open-session/samples')({clock,projects:()=>window.demo.projects});
const openSession=require('open-session/index')({
  Pop,item,button:$('openSession'),status,wait:(...shown)=>showOpening(...shown),focusDraft:()=>draftEditor.focus(),
  place:()=>({machine:st.machine,agent:st.harness,folder:st.folder,name:HH().name}),
  source:sessionSamples||require('real/earlier-sessions')({links:host.agents,projects:()=>window.demo.projects}),
  leaveNew(){home=false;context();busy(true)},
  backToNew(){home=true;busy(false);context();render()},
  async begin(session){
    busy(false);
    if(real)await continueReal(session);
    else{turns=sessionSamples.turns();cfg.title=session.title;context();render();save()}
    host.changed(window);
  }
});
$('openSession').innerHTML=textIcon('history')+'<span>Open Session…</span>';
const renderPrimary = require('editor/primary')($('send'), textIcon, startCall, begin);
/*EDITOR*/
// After a failed start, the line keeps the reason, see frame.html.
function status(label,buttons=[]){if(startFault)return;$('status').hidden=!label;$('status').textContent=label;for(const [text,fn] of buttons){let b=document.createElement('button');b.className='minibtn';b.textContent=text;b.onclick=fn;$('status').append(' ',b)}}
// A conversation goes on while its first message starts the agent.
// A chat can connect while the user is in the panel, for example at a question there. It does not take the focus then.
const hasFocusHere=()=>!window.frameElement||window.parent.document.activeElement===window.frameElement;
function busy(value){if(value&&speechMode&&!(launch&&speechMode==='voice'))leaveSpeech();connecting=value;renderSessionInfo();$('input').disabled=value;document.querySelectorAll('.crow button').forEach(b=>b.disabled=value);if(!value){renderComposer();if(hasFocusHere())$('input').focus()}}
let launch=null, hintTimer;
function clearLaunchTimers(){clock.cancel(hintTimer);clock.cancel(timer)}
function restoreLauncher(){
  if(!launch)return;
  clearLaunchTimers();
  const {saved}=launch;
  work?.ended();
  turns.pop();launch=null;home=true;if(!st.clown)chatName.reset(cfg,'');busy(false);status('');
  draftEditor.restore(saved);context();render();
}
function cancel(){restoreLauncher()}
function launchTurn(){
  clearLaunchTimers();status('');busy(true);
  const t=turns.at(-1);
  launch.phase='connect';t.launch='connect';t.notice='';
  render();
  hintTimer=clock.after(()=>{t.launch='starting';launch.phase='starting';render()},650);
  if(real)return launchReal(launch,t);
  const slow=fail||st.machine==='vps'||st.machine==='remote-wsl'||['connect','sending','starting'].includes(cfg.review?.scene);
  timer=clock.after(()=>{
    if(fail||st.machine==='vps'){
      clearLaunchTimers();fail=false;
      launch.phase='failed';t.launch='failed';work?.ended();render();$('retryLaunch').focus();return;
    }
    launch.phase='sending';render();
    timer=clock.after(()=>{
      clearLaunchTimers();delete t.launch;launch=null;busy(false);
      // The name of a sample chat stands for its session, and it gets the name of the task now.
      if(work){host.changed(window);chatTasks.take(work.number);endWork()}
      if(!cfg.synthetic&&!ask&&(!cfg.review||['home','draft','markdown','connect','starting','sending','fail'].includes(cfg.review.scene)))return recordedTurn(0,t);
      send(t.user,t);
    },slow?450:80);
  },slow?1250:220);
}
/*REAL_CHAT*/
function begin(){
  if(launch){if(launch.phase!=='failed')cancel();return}
  if(connecting||disconnected)return;
  if(!home)return submit(false);
  if(document.body.classList.contains('editing'))setDraftLayout("bottom");
  const draft=$('input').value,file=attachment;
  if(!draft.trim()&&!file)return;
  const saved=draftEditor.snapshot(),user=draftEditor.markdown().trim();
  draftEditor.clear();launchWith(user,saved);
}
// The task that this chat starts to work on: {number, name, text, ended()}. The chat takes it when its agent is there. It
// stays after a failed or cancelled start, because the user can send the same message again.
let work;
function startWork(given){
  work=given;
  window.addEventListener('pagehide',given.ended);
  launchWith(given.text,{refs:[],text:given.text,start:given.text.length,end:given.text.length,attached:[]});
}
function endWork(){work?.ended();work=undefined}
// saved: the draft that comes back after a cancelled start. before: {error, work} of this start before the window started again.
function launchWith(user,saved,before){
  if(before?.work)work={...before.work,ended(){}};
  // The user wrote another message in place of the one about the task.
  if(work&&!user.includes(work.number))endWork();
  launch={saved,phase:'connect'};
  turns.push({user,t:(cfg.synthetic||real||ask)?clock.date().toTimeString().slice(0,8):localStamp(examples[0],examples[0].t),tools:[],launch:'connect'});
  home=false;
  // The next start of the window must not take the agent of another chat.
  st.from='user';
  // A clown has its name, and its folder is no place for other chats.
  if(!st.clown){cfg.title=unnamedSession();if(work)chatName.rename(cfg,work.name);if(!before)reportLaunch()}
  context();
  if(!before?.error)return launchTurn();
  busy(true);failLaunch(before.error,before.isArchived);
}

$('input').onkeydown=e=>{
  const id=bindings.command(e);
  if(id==='send'||id==='follow'){e.preventDefault();home?begin():submit(id==='follow')}
  else if(id==='newline'){e.preventDefault();draftEditor.insertText('\n')}
  else if(id==='level'){e.preventDefault();pickLevel()}
};
function loadConversation(firstMessage){
  turns=structuredClone(examples);
  if(firstMessage?.trim()){
    turns[0].user=firstMessage;turns[0].shots=[];
  }
  home=false;context();render();
  if(firstMessage?.trim())for(const el of [$('chat'),$('activity')]){el.follow=false;el.scrollTop=0}
}
// The tabs of the side panel belong to the chat.
function keepLayout(){if(panels&&(!home||require('panels/alone')))cfg.layout=panels.snapshot()??cfg.layout}
function save(){
  keepLayout();
  if(real)return saveReal();
  if(home||launch||cfg.review)return host.save(window,cfg);
  cfg.annotations=messageParts.snapshot(turns,st.queue)??cfg.annotations;
  cfg.history=structuredClone(turns);
  for(const t of cfg.history){
    // A question, a failure and a silent command go on from the saved turn.
    if(t.waits||t.fault||t.quiet)continue;
    if(t.working||t.streaming||t.tools.some(x=>x.live)){
      t.working=t.streaming=t.thinking=false;
      t.tools.forEach(x=>x.live=false);
      t.notice='Stopped.';
    }
  }
  cfg.asleep=agentTurn.asleep();
  cfg.state={...cfg.state,model:st.model,harness:st.harness,folder:st.folder,machine:st.machine,level:st.level,next:st.next};
  host.save(window,cfg);
}
function interruptSession(){
  disconnected=true;
  // A new process does not finish the work that the model left.
  if(turns.at(-1).fault!=='model')delete turns.at(-1).fault;
  stop();
  busy(true);
  renderQueue();
  $('chat').querySelector('[data-retry-compact]')?.remove();
}
function restart(){
  if(home)return;
  interruptSession();
  status('');restarting.show(`Restarting ${HH().name}…`);
  if(real)return restartReal();
  clock.cancel(timer);
  timer=clock.after(()=>{disconnected=false;busy(false);restarting.hide();render()},1100);
}
function simulate(mode){
  if(mode==='feedbackFail')return messageParts.failNext();
  if(mode==='fail'){fail=true;status('The next connection will fail.');return}
  if(mode==='ask'){ask=true;status('The next message will request a decision.');return}
  if(mode==='exit'&&launch){clearLaunchTimers();fail=false;launch.phase='failed';turns.at(-1).launch='failed';render();return}
  if(mode==='exit'&&!home)agentTurn.simulate('exit');
}
// more: what stands below the field, such as another choice.
function dialog(title,value,accept,more){const d=$('dialog');d.returnValue='';d.querySelector('.more')?.remove();if(more){more.classList.add('more');$('answer').after(more)}$('label').textContent=title;$('answer').value=value;d.querySelector('.actions [type=button]').onclick=()=>d.close();require('modal')(d);$('answer').select();d.onclose=()=>{if(d.returnValue==='ok'&&$('answer').value.trim())accept($('answer').value.trim());$('input').focus()}}
async function copy(text){
  host.clip=text;
  try{
    await navigator.clipboard.writeText(text);
    toast('Copied');
  }catch{
    // A sandboxed review has no clipboard.
    toast(cfg.live?'Could not copy: the clipboard is blocked here':'Copied to prototype clipboard');
  }
}
function revealHistory(){
  if(panels)panels.openHistory();
  else if($('main').classList.contains('noact'))toggleAct();
}
function messageActions(){
  if($('retryLaunch'))$('retryLaunch').onclick=launchTurn;
  if($('changeLaunch'))$('changeLaunch').onclick=()=>{restoreLauncher();$(real?'agent':'machine').click()};
  save();
}
$('chat').addEventListener('click',e=>{
  const control=e.target.closest('.acts>button');
  if(!control||control.hasAttribute('data-more'))return;
  const turn=control.closest('.turn'),reply=control.closest('.reply-wrap');
  if(control.title==='Copy'){
    copy(reply?[...reply.querySelectorAll('.response')].map(e=>e.innerText).join('\n\n'):wordsOf(turn));
    return;
  }
  const groups=reply?.querySelectorAll('.work-group')||[];
  if(groups.length)return showWork(...groups);
  revealHistory();
  showTargets([$('activity').children[Array.from($('chat').children).indexOf(turn)+1]]);
});
function sessionItem(session){
  const current=session.id===cfg.id;
  return item(session.title,()=>{draftEditor.focus();host.openRecent(session.id)},current?'This window':'',current);
}
function recentMenu(){
  const recent=host.recent().map(sessionItem);
  return [
    ...(recent.length ? recent : [item('No recent sessions',null,'',true)]),
    {sep:true},
    // No state: the project window has no File submenu of recent sessions.
    item('More…',searchAllSessions,home?'':bindings.key('recent')),
    item('Clear Recently Opened',()=>host.clear(),'',!recent.length)
  ];
}
// A new chat continues a session of its own choices. A running one looks through the sessions of all agents.
function searchSessions(){
  if(home&&!st.clown&&!launch&&!connecting)openSession.show();else searchAllSessions();
}
function searchAllSessions(){
  if(real)return searchStored();
  Pop.open({anchor:$('titlebar'),align:'center',width:440,items:host.list().map(sessionItem),
    filter:true,placeholder:'Search sessions…',onClose:draftEditor.focus,
    onPick:i=>i.run()});
}
// One row for each message of the user. The new chat ends with its answer.
function fork(){
  const rows=turns.filter(({user})=>user).map(turn=>{
    const place=forkPlace(turn,turn.responses?.at(-1)?.agentId,true);
    return item(turn.user,()=>openFork(place),'',!!place.problem);
  });
  menu($('titlebar'),rows,i=>i.run());
}
const zoom = require('zoom')(Pop);
function paste(){if(connecting)return;if(draftEditor.active())return draftEditor.pasteText(host.clip);const a=$('input');a.setRangeText(host.clip,a.selectionStart,a.selectionEnd,'end');a.focus();draftEditor.changed();draftEditor.reconcile()}
function closeWindow(){save();host.close(window)}
function renameSession(){
  if(titleSettings?.available())return titleSettings.open();
  dialog('Rename session',cfg.title,rename);
}
// The name from the user stays, also when the agent has another one.
function rename(title){
  chatName.rename(cfg,title);
  keepName();
}
async function resetName(){
  chatName.reset(cfg,await defaultName());
  keepName();
}
function keepName(){
  renderCaption();
  if(home&&st.clown)showClownGreeting();
  save();
  host.changed(window);
}
// Earlier versions did not keep the title from the agent when the user chose a name.
async function defaultName(){
  if(!cfg.defaultTitle&&real)cfg.defaultTitle=await storedTitle();
  return cfg.defaultTitle||unnamedSession();
}
function sessionIdle(){
  return !home && !st.running && replayIndex < 0 && !disconnected && !connecting;
}
function shortcutHelp(){
  return bindings.commands.map(({id,name})=>(bindings.keys(id).join(' / ')||'Not set')+': '+name).join('\n');
}
function actions(){
  const busy=!sessionIdle();
  return {
    File:[action('window',()=>host.open()),action('open',searchSessions),
      {...action('recent',searchSessions),submenu:recentMenu},action('export',exports.chat,home),...host.inBrowser?[]:[action('close',closeWindow)]],
    Edit:[action('copy',()=>copy(getSelection().toString()||$('input').value)),action('paste',paste,!host.clip),
      action('all',()=>{if(draftEditor.active())return draftEditor.selectAll();$('input').focus();$('input').select()})],
    View:[...(window.demo?.projects?[action('sidebar',()=>window.demo.projects.toggle())]:[]),action('palette',palette),
      // No state: only the standalone preview without projects has Toggle Activity.
      action('panel',toggleAct,isHome(),panels?undefined:'Toggle Activity'),...(panels?panels.actions():[]),
      ...(tabKeys?.actions()??[]),action('summaries',()=>appSettings.open('summaries')),action('settings',()=>appSettings.open()),
      action('zoomIn',()=>zoom.change(10)),action('zoomOut',()=>zoom.change(-10)),action('zoomReset',()=>zoom.change(0))],
    Session:[action('rename',renameSession,home||!!launch),action('compact',compact,busy),action('model',pickModel),
      action('level',pickLevel),action('fork',fork,busy),action('stop',stop,!st.running&&!launch&&replayIndex<0),
      action('restart',restart,home||connecting),action('latest',()=>$('jump').click(),home),
      action('copyLast',()=>copy([...document.querySelectorAll('.reply')].at(-1).innerText),!document.querySelector('.reply'))],
    Help:[action('help',()=>showText('Keyboard Shortcuts',shortcutHelp())),action('about',()=>showText('About Circus',aboutText()))]
  };
}
function palette(){const entries=actions();Pop.open({anchor:$('titlebar'),width:520,filter:true,placeholder:'Type a command',items:[...entries.Session,...entries.File,...entries.View,...entries.Edit,...entries.Help].filter(i=>!i.off&&i.run!==palette),onPick:i=>{windowPages.leave();i.run()}});Pop.el.classList.add('commands');Pop.el.querySelector('input').focus()}
function mainMenuButton(){
  return $('menuBtn').offsetWidth?$('menuBtn'):$('menubar').firstElementChild;
}
function toggleMenu(button,items){
  if(Pop.anchor===button)return Pop.close();
  menu(button,items,i=>i.run());
  button.setAttribute('aria-expanded','true');
}
function menus(){
  for(const name of Object.keys(actions())){
    const button=document.createElement('button');
    button.className='tb-btn';
    button.textContent=name;
    button.onclick=()=>toggleMenu(button,actions()[name]);
    button.onmouseenter=()=>{
      if(Pop.anchor?.parentElement===$('menubar')&&Pop.anchor!==button)button.click();
    };
    $('menubar').append(button);
  }
  $('menuBtn').onclick=()=>{
    const {File,...groups}=actions();
    const branches=Object.keys(groups).map(name=>({name,submenu:()=>actions()[name]}));
    toggleMenu($('menuBtn'),[...File.slice(0,-1),{sep:true},...branches,{sep:true},File.at(-1)]);
  };
}
function variant(compact){
  if(Pop.desktop)Pop.close();
  $('titlebar').classList.toggle('classic',!compact);
}
/*TITLE_BAR_JS*/
document.addEventListener('keydown',e=>{if(e.defaultPrevented||document.querySelector('dialog[open]'))return;
  const id=bindings.command(e);
  if(id==='menu'){
    e.preventDefault();
    if(!window.demo.projects)mainMenuButton().click();
    return;
  }
  if(Pop.isOpen()){
    if(id==='recent'){
      e.preventDefault();
      if(Pop.desktop)searchSessions();
    }
    return;
  }
  if(window.demo.projects && id==='sidebar'){
    e.preventDefault();
    if(!e.repeat)window.demo.projects.toggle();
    return;
  }
  if(windowPages.takeKey(e,id))return;
  if(e.key==='Escape'&&document.body.classList.contains('editing')){e.preventDefault();setDraftLayout("bottom");return}
  if(!id||id==='latest'&&e.target.closest('#input,#rich')&&bindings.key(id)==='Ctrl+End')return;
  if(id==='stop'&&launch){cancel();return}
  const cmd=Object.values(actions()).flat().find(i=>i.id===id);
  if(cmd){e.preventDefault();if(!cmd.off)cmd.run()}
});
document.addEventListener('keydown',e=>{
  if(!Pop.isOpen()||!Pop.el.classList.contains('desktop')||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  const buttons=[...$('menubar').children],index=buttons.indexOf(Pop.anchor);
  if(index<0)return;
  e.preventDefault();buttons[(index+buttons.length+(e.key==='ArrowRight'?1:-1))%buttons.length].click()
});
// The models that pick records for a message start when the user begins to write or to speak. A scene of the review can record
// before the memory is ready.
let beginMessage=()=>{};
// The microphone has one user at a time: a dictation or a call.
/*SPEECH*/
const keptRecordings=require('speech/kept-recordings')({recordings:host.recordings??require('speech/sample-recordings'),assets:host.images,save:saveRecording});
require('speech/recording-list')({button:$('dictate'),kept:keptRecordings,icon:textIcon,Pop,actions:keptActions});
function leaveSpeech(){speechMode==='dictate'?closeDictation():endCall()}
const noteParts={microphone:{},isTaken:()=>!!speechMode,drawSound,clock,reasonOf};
const voiceNotes=require('speech/voice-note')({...noteParts,
  assets:host.images,save:saveRecording,discard:discardRecording,recordings:host.recordings,canRecord:()=>speechMode!=='voice'&&messageTools.hasVoice()&&canRecord(),
  isDeaf:()=>!!real&&!real.takesAudio(),prepare:src=>real.prepareRecording(src),
  changed(){if(voiceNotes.isRecording())beginMessage();extensions.emit('recording')}
});
const wordsOnly=require('speech/words-only')({...noteParts,transcription,recordings:host.recordings,drop:name=>host.recordings.ask('drop',{name}),
  canRecord:()=>speechMode!=='voice'&&messageTools.hasVoice(),changed(){extensions.emit('recording')}
});
// The popups of extensions belong to the page, so they cannot open over a modal dialog.
textFields.start((field,{isInDialog}={})=>require('editor/text-field')({field,textIcon,voice:wordsOnly,...(isInDialog?{look:'icon-button'}:{tools:messageTools})}));
// During a conversation the user marks things too, so Escape first closes the window of a comment or stops the tool.
function givesEscape(e){
  if(document.querySelector('.feedback-popup:popover-open,.inspect[aria-pressed=true]'))return true;
  const pen=[...document.querySelectorAll('.drawing')].find(surface=>surface.checkVisibility());
  // The pen hears only the keys of its own view.
  if(pen&&!pen.contains(e.target)){
    e.preventDefault();e.stopImmediatePropagation();
    pen.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  }
  return !!pen;
}
document.addEventListener('keydown',e=>{
  if(speechMode&&e.key==='Escape'&&!Pop.isOpen()&&!document.querySelector('dialog[open]')){
    if(speechMode==='voice'&&givesEscape(e))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(speechMode==='dictate')$('dropTake').click();else leaveSpeech()
  }
},true);
/*DOCUMENT_REVIEW*/
const contents=require('contents/index')();
document.addEventListener('focusin',({target})=>contents.choose(target));
let changesReview,filesReview,fileViewers,largePicture;
const embeds=require('embeds/index')({
  render:draftEditor.render,steps:{editDiff,codeRow,esc},openLink:require('links/index').open,icon:ico('copy'),
  async give(content){
    try{
      const got=await content();
      if(typeof got==='string')return copy(got);
      await require('picture-menu').copyPicture(got);
      toast('Copied');
    }catch(error){toast('Could not copy: '+(error.name==='NotAllowedError'?'the clipboard is blocked here':error.message))}
  },
  async openFile(name){
    const found=await filesOf().find(name);
    if(found)filesReview.openFile({name:require('links/names').nameOf(found.path),...found});
    else toast(`No file ${name}`);
  },
  fill(values){
    addToMessage(values.map(([name,value])=>`- ${name}: ${value}`).join('\n'));
    draftEditor.focus();
  },
  changed(work){work();followColumns()},
  contents,chat:$('chat'),room:$('main'),commentIcon:composerIcon('comment')
});
const reviews=()=>[embeds.review,changesReview,filesReview,...(fileViewers?.reviews()||[]),...extensions.reviews(),largePicture].filter(Boolean);
require('picture-menu')({clock});
require('copy-block').watch(document,copy);
const savedMarks=require('contents/kept')(cfg.annotations,turns);
messageParts.add(savedMarks.part);
const chatPlaces=require('contents/chat-places')({chat:$('chat'),history:$('activity'),keepHistory,
  openStep(step){
    if(step.id.startsWith('side-'))revealHistory();
    else panels?.showChat();
    const group=step.closest('.work-group,.work-block');
    if(group)openWork(group,true);
  },
});
const addAnnotator=require('contents/annotators')({contents,messageParts,chatPlaces,marks:savedMarks.marks,
  // The views with places of comments.
  views:{
    reveal(mark){
      // Files can show the comment of a view that is gone. While it is open, it comes before an answer with the same file.
      const isInFiles=panels?.currentPane()==='docFiles'&&filesReview?.has(mark);
      const review=isInFiles?filesReview:reviews().find(review=>review.has(mark))||(filesReview?.canTake(mark)&&filesReview);
      if(!review)return toast('No view can show this comment now. Its extension can be off in Settings.');
      review.reveal(mark);
    },
    has:mark=>reviews().some(review=>review.has(mark)),
    sync:()=>reviews().forEach(review=>review.sync()),
    picture(marks){
      let picture;
      for(const review of reviews())picture||=review.picture(marks);
      return picture;
    }
  },
  prepareJump(){
    if(document.body.matches('.editing:not(.side-edit)'))setDraftLayout('bottom');
    reserveDraftSpace();
  },
  chat:$('chat'),history:$('activity'),panels,keepSelection,updateJump,answer:pricingAnswer,
  draftEditor,clock,submit,sendMessage:messageParts.send,renderComposer,save,
  isOffline:()=>disconnected||connecting,isRecording:()=>speechMode==='dictate',
  conversation:{isOn:()=>speechMode==='voice',point:()=>pointInCall()},
  composerIcon,textIcon,chevron,cross:require('cross').cross,Pop,toast,
  reviewPicture,pictureToolbar,markedPicture,voice:voiceNotes,createVoiceRow:require('speech/voice-row')
});
contents.follow(isOn=>{for(const id of ['chat','activity'])$(id).classList.toggle('no-comments',!isOn)});
if(panels)largePicture=require('editor/large-picture')({preview:draftEditor.preview,contents,reviewPicture,composerIcon,toast});
function shortcutTitles(){
  for(const [button,id] of Object.entries({menuBtn:'menu',openSession:'open',modelChip:'model',levelChip:'level',jump:'latest',
    actToggle:'panel',closePane:'panel',findChat:'find',findPanel:'findAll'})){
    const el=$(button);
    if(el)el.title=bindings.title(id,el.title.replace(/ \([^()]*\)$/,''));
  }
}
shortcutTitles();
bindings.watch(()=>{shortcutTitles();renderComposer()});
icons();menus();variant(host.compact);
if(!panels)toggleAct();
require('links/index').start({pages:panels&&host.pages,openElsewhere:host.openOutside,Pop,composerIcon,textIcon,ico,copy});
context();render();
agentTurn.ready();
/*REVIEW*/
// What Files and its viewers show. Extensions can use the viewers from their start.
let fileParts;
/** place: {machine, folder} of another chat. */
function filesOf(place){
  const {system,sampleFile,openWith,openReal,diskOf,openWithOf}=fileParts??{};
  if(place&&diskOf)return {find:diskOf(place).find,openWith:openWithOf(place)};
  return {openWith:openReal||openWith,find:async name=>system?system.file('find',{name,folder:st.folder}):sampleFile?.(name)&&openWith.targetOf(sampleFile(name))};
}
const drawAnswer=require('embeds/answer')({render:draftEditor.renderAnswer,embeds,blocks:()=>draftEditor.blocks,toast,filesOf});
if(panels&&(cfg.synthetic||real)){
  const projectFiles=require('files/example')(samplePicture());
  const programs=(folder,system)=>require('files/open-with')({Pop,ico,composerIcon,textIcon,chevron,esc,toast,copy,folder,system,more:path=>[...menuRows.file].map(draw=>draw(path)).filter(Boolean)});
  const openWith=programs(()=>st.folder);
  // The examples know only the files of the sample project.
  const sampleFile=name=>projectFiles.find(({path})=>path===name||path.endsWith('/'+name));
  // The files of a chat are on its machine, which a new chat can still change.
  const systemOn=machine=>cfg.live&&host.agents&&{async file(...request){
    const files=host.agents.on(machine());
    await files.opened;
    return files.file(...request);
  }};
  const system=systemOn(()=>st.machine);
  const openReal=system&&programs(()=>st.folder,system);
  const disk=system&&require('files/disk')({system,folder:()=>st.folder,machine:()=>st.machine,session:()=>cfg.real?.session});
  const diskOf=system&&(({machine,folder})=>require('files/disk')({system:systemOn(()=>machine),folder:()=>folder,machine:()=>machine}));
  fileViewers=require('files/viewer')({disk,diskOf,players:documentPlayers,contents,
    steps:{editDiff,codeRow,fileName,counted,chevron,esc},render:draftEditor.render,drawAnswer,reviewPicture,
    openWith:openReal||openWith,openLink:require('links/index').open});
  const openWithOf=({machine,folder})=>programs(()=>folder,systemOn(()=>machine));
  fileParts={projectFiles,openWith,openReal,system,disk,diskOf,openWithOf,sampleFile};
  embeds.connect({disk,viewers:fileViewers,project:()=>st.folder,diskOf,openWith:()=>openReal||openWith,openWithOf});
}
const chatOptions=panels&&require('chat-options')({button:$('chatOptions'),isMenu:node=>!!Pop.el?.contains(node),closeMenus:()=>Pop.close(),rows:()=>[...[...menuRows.chat].flatMap(draw=>draw()??[]),{name:'Export…',run:exports.chat}]});
chatOptions?.add(reading.section);
chatOptions?.add(textWidth.section);
if(panels&&(cfg.synthetic||real)){
  const item=()=>window.frameElement?.topic,machine=()=>cfg.synthetic?'':host.agents.machineOf(st.machine)??'';
  const recall=require('memory/chat-recall')({settings:()=>settingsSource.settings(),own:()=>item()?.recall,
    projects:()=>(window.demo.projects?.around(item())??[]).map(({id,name})=>cfg.synthetic?name:window.demo.projects.sharedId(id)??id),
    choose:choice=>window.demo.projects.chooseRecall(item(),choice),isFar:()=>!!machine()});
  chatOptions.add(recall.section);
  beginMessage=require('memory/early-start')({fields:[$('input'),$('rich')],isOn:recall.isOn,started:parent.runner.memoryStarts??=new Map(),machine,
    ask(){
      const session=cfg.real?.session,samples=sampleMemory();
      return (samples?samples.ask:host.agents.on(st.machine).list)({method:'POST',path:'/memory/wake',body:session?{chat:{agent:st.harness,session}}:{}});
    }});
}
extensions.begin({
  panel:panels,passwords,transcription,agents:{...agentMenus,icon:harnessIcon},profiles:require('settings/profiles')(settingsSource),databases:host.databases??null,links:{...require('links/index'),files:fileParts&&require('links/files').createNamed({...filesOf(),open:target=>filesReview.openFile(target)})},settings:appSettings,pages:windowPages,chatOptions,
  webPages:panels&&host.pages?require('web-pages/index')({pages:host.pages,zoom:paneZoom}):null,
  isSample:!!(panels&&cfg.synthetic),messageParts,messageTools:{...messageTools,finishRecording:voiceNotes.finish,writeFiles:voiceNotes.writeAll,isRecording:()=>recorder.dataset.phase==='recording'||voiceNotes.isRecording(),isTalking:()=>speechMode==='voice'},
  fileKinds:fileViewers||{addKind:()=>()=>{}},
  comments:require('extensions/comments')({viewers:()=>fileViewers,contents,panels}),addAnnotator,menuRows,shownFiles,fileFilters
});
if(fileParts){
  const {projectFiles,openWith,openReal,system,disk}=fileParts;
  if(cfg.photo)attachShotList(panels.openArtifact);
  require('links/files')({
    ...filesOf(),boxes:[$('chat'),$('activity')],toast,open:target=>filesReview.openFile(target)
  });
  changesReview=require('changes/index')({
    // A real chat shows all uncommitted changes of its folder. Here only the example with edits has some.
    ...disk?{disk}:{files:turns.some(turn=>turn.tools?.some(call=>stepActions(call).some(action=>action.after!==undefined)))?require('changes/example'):[]},
    options:cfg,save,panels,contents,composerIcon,textIcon,openWith:openReal||openWith,
    steps:{editDiff,diffParts,diffText,codeRow,codeGap,changeCount,fileFate,fateWords,fileName,counted,chevron,esc}
  });
  filesReview=require('files/index')({
    ...(system?{disk,shownFiles:()=>[...shownFiles].flatMap(list=>list()??[])}:{files:projectFiles,artifacts:turns.some(turn=>turn.pricing)?agentDocuments():undefined}),
    viewers:fileViewers,options:cfg,save,panels,Pop,composerIcon,steps:{fileName,counted,chevron,esc},openWith:openReal||openWith,filters:fileFilters,projectName:require('links/names').nameOf(st.folder)
  });
}
if(panels&&(cfg.synthetic||real)){
  const samples=parent.runner.sampleTasks??=require('tasks/samples')();
  // The settings belong to this machine, also in a chat of another one.
  const here=samples??{ask:request=>host.agents.on('').list(request),watch:run=>host.agents.on('').watchWork(topic=>{if(!topic||topic==='tasks')run()})};
  window.addEventListener('pagehide',require('tasks/copy-settings')({...here,add:appSettings.add,Pop,esc,toast}));
  // A sample chat has no session, so its name stands for it.
  const chatOf=({agent,session})=>{
    const {projects}=window.demo,found=samples?projects?.chats().find(({name})=>name===session):projects?.withSession({agent,session,machine:host.agents.machineOf(st.machine)});
    return found&&!found.gone?{name:found.name,open:()=>projects.select(found)}:undefined;
  };
  // The project of a task. A window that does not know it takes the one of this chat.
  const placeOf=({project_id:id})=>id?place=>(samples?place.name:window.demo.projects.sharedId(place.id))===id:undefined;
  chatTasks=require('tasks/index')({
    shared:parent.runner,panels,documents:$('documents'),Pop,icon:composerIcon,textIcon,copy,markdown:drawAnswer,chatOf,
    agentIcon:agent=>`<span class="ico" aria-hidden="true">${harnessIcon(agent)}</span>`,
    agentName:nameOfHarness,
    source(){
      if(samples)return samples;
      const link=host.agents.on(st.machine);
      return {key:host.agents.machineOf(st.machine)??'',ask:request=>link.list(request),addressOf:session=>link.addressOf(session),watch:run=>link.watchWork(topic=>{if(!topic||topic==='tasks')run()})};
    },
    chat(){
      const item=window.frameElement?.topic;
      const around=(item?window.demo.projects?.around(item)??[]:[]).map(place=>({name:place.name,isPrivate:!!place.private,
        id:samples?place.name:(window.demo.projects.sharedId(place.id)??place.id)}));
      const owner=item&&window.demo.projects?.ownerOf();
      return {name:item?.name??cfg.title??'',agent:samples?chatAgent():real?.agent().harness??st.harness,owner:owner?{name:owner.name,...samples?{agent:holderOf(owner.name)?.agent,session:owner.name}:window.demo.projects.sessionOf(owner)}:undefined,session:samples?item?.name:cfg.real?.session,isFar:!samples&&!!host.agents.machineOf(st.machine),isClown:!!item?.clown,around};
      // The holder of a sample task names an agent that the user can change.
      function holderOf(name){return samples.tasks.find(({chat})=>chat?.session===name)?.chat}
      function chatAgent(){return holderOf(item?.name)?.agent??st.harness}
    },
    locks:require('machine-locks')({own:navigator.locks,service:parent.runner.locks}),toast,
    nextAgent:task=>window.demo.projects?.startFor(placeOf(task),hereFor()).harness,
    openChat:(task,words)=>window.demo.projects.startWork(placeOf(task),words,hereFor()),
    kept:{get:()=>cfg.task,set(number){cfg.task=number;save()}},
    isHidden:()=>!!window.frameElement?.hidden,paintSteps:()=>paintPlans()
  });
}
if(panels&&(cfg.synthetic||real)){
  const samples=sampleMemory();
  // The sidebar comes after the page.
  const projects=()=>window.demo.projects,machineOf=()=>host.agents.machineOf(st.machine),item=()=>window.frameElement?.topic;
  // A sample chat has no session, and a sample project no ID, so their names stand for them.
  const coreId=place=>samples?place.name:projects()?.sharedId(place.id)??place.id;
  const around=()=>item()?projects()?.around(item())??[]:[];
  // A private project makes all projects inside it private.
  const isPrivate=place=>!!place&&(!!place.private||isPrivate(place.parent));
  const describe=place=>({id:coreId(place),name:place.name,icon:projects()?.iconOf(place)??composerIcon('folder'),isPrivate:isPrivate(place)});
  chatMemory=require('memory/index')({
    shared:parent.runner,panels,documents:$('documents'),icon:composerIcon,esc,toast,markdown:drawAnswer,openSettings:()=>appSettings.open('memory'),entries:extensions.answerEntries,showPlace,
    repaint:()=>extensions.emit('entries'),agentIcon:agent=>`<span class="ico" aria-hidden="true">${harnessIcon(agent)}</span>`,
    chatOf({agent,session},isOwn){
      const found=samples?projects()?.chats().find(({name})=>name===session):projects()?.withSession({agent,session,machine:isOwn?undefined:machineOf()});
      return found&&!found.gone?{name:found.name,icon:projects().iconOf(found),open:()=>projects().select(found)}:undefined;
    },
    source(isOwn){
      if(samples)return samples;
      const link=host.agents.on(isOwn?'':st.machine);
      return {key:isOwn?'':machineOf()??'',ask:request=>link.list(request),watch:run=>link.watchWork(topic=>{if(!topic||topic==='memory')run()})};
    },
    chat(){
      return {agent:samples?'pi':st.harness,session:samples?item()?.name:cfg.real?.session,isFar:!samples&&!!machineOf(),isClown:!!item()?.clown,
        projects:around().map(describe),
        allProjects:()=>projects()?.allProjects().map(describe)??[]};
    },
    isHidden:()=>!!window.frameElement?.hidden
  });
  if(samples){
    let count=0;
    for(const data of samples.recalls[item()?.name]??[])setTimeout(()=>demoEntries.addEntry('memory_recall',data));
    const put=()=>{for(const {data} of (samples.entries[item()?.name]??[]).slice(count)){count++;demoEntries.addEntry('memory',data)}};
    window.addEventListener('pagehide',samples.watch(put));
    setTimeout(put);
  }
}
const instructionNotes=require('instructions/notes')({
  entries:extensions.answerEntries,client:instructions,esc,diffHtml,
  nameOf:place=>demo.projects?.kept.all().find(project=>project.place===place)?.name,
  show(place){
    const project=demo.projects.kept.all().find(project=>project.place===place);
    project?appSettings.openAt('projects',project.id):appSettings.open('instructions');
  }
});
if(instructionSamples&&window.frameElement)setTimeout(()=>instructionSamples.follow(window.frameElement.topic?.name,data=>demoEntries.addEntry('instructions',data)));
panels?.restore(home&&!require('panels/alone')?undefined:cfg.layout);
panels?.start();
if(agentSetup){
  let lackedAgent=false;
  agentInstall=require('agents/setup')({
    source:agentSetup,parts:setupParts,settings:appSettings,place:document.querySelector('.compose-stack'),isHome:()=>home,esc,
    menu:(anchor,items,onPick)=>Pop.open({anchor,items,onPick}),start:()=>draftEditor.focus(),
    working:id=>window.demo.projects?.working(id)??[],toast,
    changed(){
      const offered=offeredAgents(),own=offered.find(({id})=>id===st.harness);
      // The chosen agent tells its models only after its installation.
      if(home&&!launch&&offered.length&&(!own||lackedAgent))configure(own??offered[0]);
      lackedAgent=!own;
    }
  });
  window.addEventListener('pagehide',agentInstall.stop);
  if(cfg.agentSetup)require('review/agent-setup')(cfg.agentSetup,{setup:agentInstall,settings:appSettings});
}
require('tips/watch')({tips,openSettings:()=>appSettings.open('tips'),canSteer:()=>st.running&&steers(),isMenuOpen:()=>Pop.isOpen(),textIcon});
