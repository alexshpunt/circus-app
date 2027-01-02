// How a chat with a real agent uses the window: it starts here, and each change of the session comes here.
const showOpening=require('real/opening')($('main'));
const olderTurns=cfg.live&&require('real/older-turns')({chat:$('chat'),history:$('activity'),fillsHistory:()=>!!real.conversation.before&&isStartDrawn()&&stepFilter.takesOlder(),load(){
  // The place of the reader is known only when the last part is drawn.
  if(isStartDrawn())real.loadOlder();
}});
const isStartDrawn=()=>$('chat').firstElementChild?.turn===turns[0];
// For who looks for a place of the chat. A part is drawn a moment after it came.
async function loadOlderPart(){
  if(!await real.loadOlder()){
    if(real.conversation.before)throw new Error('The older part of the chat did not come');
    return false;
  }
  for(const until=Date.now()+3000;!isStartDrawn()&&Date.now()<until;)await new Promise(requestAnimationFrame);
  return true;
}
// The chat and Files have the same controls for a sound.
const soundControls=require('sound-controls')({textIcon,Pop});
// The texts of the agent in these turns, in their order. A sample has no IDs.
const answersIn=list=>list.flatMap((turn,at)=>(turn.responses??[]).map(({agentId,text,rt},index)=>({id:agentId??`sample-${at}-r${index}`,text,time:rt,turn})));
const answers=()=>answersIn(turns);
async function readOlderAnswers(before){
  const part=await real.readOlder(before);
  return {answers:answersIn(part.turns),before:part.before};
}
async function showAnswer(id,find){
  const rowOf=()=>{
    const turn=answers().find(answer=>answer.id===id)?.turn;
    return turn&&[...$('chat').children].find(row=>row.turn===turn);
  };
  while(!rowOf()&&real&&await loadOlderPart());
  const row=rowOf();
  // One turn can have several answers, so its row alone is not the place.
  const own=row&&[...row.querySelectorAll('[data-answer]')].find(one=>one.dataset.answer===id);
  if(row)showPlace(find?.(row)??own??row);
  return !!row;
}
// Where a turn has the item with this ID of the agent: {step} as in stepIn(), or {response}, or nothing for the message of the user.
function placeIn(turn,id){
  const at=kind=>turn[kind].findIndex(({agentId,members})=>agentId===id||members?.includes(id));
  const call=at('tools'),thought=at('thoughts'),message=at('messages'),response=at('responses');
  return {step:call>=0?String(call):thought>=0?'t'+thought:message>=0?'m'+message:undefined,response:response>=0?response:undefined};
}
// A place that another chat or an answer leads to. A step opens in History, and a message shows in the chat. The chat can
// still open.
const OPENING=20_000;
async function showFound(id){
  if(!real)return;
  const row=turn=>[...$('chat').children].find(row=>row.turn===turn);
  let turn;
  for(const until=Date.now()+OPENING;;){
    turn=real.conversation.turnOf(id);
    if(turn&&row(turn))break;
    if(!turn&&real.conversation.before){
      // The chat told already that the part did not come.
      try{await loadOlderPart()}catch{return}
    }else if(!turn&&turns.length||Date.now()>until)return toast('This place is not in the chat any more.');
    else await new Promise(done=>setTimeout(done,100));
  }
  const {step,response}=placeIn(turn,id),{number}=row(turn);
  if(step!==undefined)return showHistoryStep(number,step);
  const answer=row(turn).querySelectorAll('.response')[response];
  if(answer)showPlace(answer);
  else showMessage(row(turn));
}
require('history/search-result').watch($('main'),place=>{
  const sidebar=window.demo.projects;
  if(sidebar)sidebar.openStep(place,host.agents?.machineOf(st.machine)).catch(error=>toast(error.message));
  else showFound(place.id);
});
// The first message or step that a compaction kept. It can be inside of long work, and in a part that is not loaded.
async function showKept(id){
  let turn;
  try{while(!(turn=real.conversation.turnOf(id))&&await loadOlderPart());}
  // The chat told it already.
  catch{return}
  const row=turn&&[...$('chat').children].find(row=>row.turn===turn);
  if(!row)return toast('This place is not in the chat any more.');
  const {step,response}=placeIn(turn,id);
  const place=step===undefined?row.querySelectorAll('.response')[response]:$(`inline-${row.number}-${step}`);
  if(place)showPlace(place);
  else showMessage(row);
}
// The messages of other agents, with the chats behind their addresses. The host can forget a closed helper.
const senders=require('message/senders')({
  ask:address=>host.agents.on(st.machine).chatIn(address),known:cfg.senders??={},keep:()=>save(),
  projects:()=>window.demo?.projects,machine:()=>host.agents?.machineOf(st.machine),
  changed:()=>redraw(turns.filter(({messages})=>messages?.length)),
});
const agentMessages=require('message/from-agent').createAgentMessages({
  senders,copy,icons:ICONS,markdown:text=>draftEditor.renderAnswer(text),once:stepOnce,
  messageOf:row=>stepIn(turnOf(row.dataset.t),row.dataset.j),
  // A chat that begins with a message of another agent is a helper.
  isTask:({address,word},turn,step)=>!!address&&!word&&step==='m0'&&turn===firstTurn()&&real?.conversation.before===undefined,
});
// The session starts before the constants of this page are there.
var agentLimits,transcription,transcripts,messageFooters,answerEntries,pieces,meeting;
// A message can be far above the last one.
function showTranscripts(){
  for(const row of $('chat').children)if(row.turn)drawTranscripts(row);
}
function drawTranscripts(row){
  const bubble=row.querySelector('.bubble');
  // The words of a joined piece stand in the row of the first one.
  if(bubble)transcripts?.draw(bubble,row.classList.contains('joined')?'':pieceText(messagesOf(row)),esc,row.thought?.map(partOf));
}
// The turns whose messages stand in this row, see speech/pieces.js.
function messagesOf(row){return row.thought??[row.turn]}
function partOf(turn){
  return pieces.isMark(turn)?{html:draftEditor.render(messageText(turn))+historyShots(turn)}:{text:turn.user};
}
function pieceText(own){return own.map(({user})=>user).join('\n\n')}
// What Copy gives: the words of a recording, if somebody wrote them down.
function wordsOf(row){
  const own=messagesOf(row),isSpoken=turn=>row.thought&&!pieces.isMark(turn);
  return own.map((turn,i)=>(!i?'':isSpoken(turn)&&isSpoken(own[i-1])?' ':'\n\n')+(transcripts?.withWords(turn.user)??turn.user)).join('');
}
function drawFooters(row){
  const own=messagesOf(row);
  messageFooters?.paint(row,{ids:own.map(({messageId})=>messageId).filter(Boolean),text:pieceText(own)});
}
function drawHead(row){
  const own=messagesOf(row),bubble=row.querySelector('.bubble');
  drawTranscripts(row);
  pieces.play(bubble,own.length>1?pieceText(own):'',own.length>1&&own.some(pieces.isMark));
  row.querySelector(':scope>.delivery')?.remove();
  row.querySelector(':scope>.u-wrap').insertAdjacentHTML('afterend',receipt(own.at(-1)));
  drawFooters(row);
}
function isAnswered(turn){
  return turn.reply!==undefined||!!turn.responses?.some(({text})=>text.trim())||!!drawnRows(turn).length;
}
$('chat').addEventListener('click',event=>{
  if(event.target.closest('[data-transcribe]'))transcripts.retry(event.target.closest('[data-recording]').dataset.recording);
});
function connectChat(){
  const start={...cfg.state};
  showMachines();
  const keepFile=asset=>require('real/keep-file').keepFile(host.agents.on(st.machine),asset);
  // The settings use the same source.
  transcription=require('speech/source')(host,chatId);
  const readKept=async path=>(await fileParts.disk.load(path)).blob;
  transcripts=require('speech/transcripts')({source:transcription?.forChat,assets:host.images,keepFile,
    readKept,keep:one=>chat.keepTranscript(one),written:(asset,text)=>keptRecordings.written(asset,text),changed:showTranscripts});
  pieces=require('speech/pieces')({chat:$('chat'),assets:host.images,isAnswered,readKept,head:drawHead});
  const pictures=require('real/pictures')({assets:host.images,save:(key,asset)=>host.saveAsset(key,asset),takesAudio:()=>chat.takesAudio(),
    toText:reference=>transcripts.textFor(reference),keepFile});
  agentLimits=require('limits/source')({agents:host.agents,place:()=>({machine:st.machine,agent:st.harness,provider:st.model?.split('/')[0]}),changed(){chat.lookAtSilence();showReal()}});
  const offeredRow=require('real/offered-row')({icon:composerIcon('prompt'),
    add(){addToMessage(chat.offered.waiting());chat.offered.drop();draftEditor.focus()},
    dismiss(){chat.offered.drop();draftEditor.focus()}});
  const showOffered=()=>offeredRow.show(chat.offered.waiting());
  document.querySelector('.compose-stack>.draft-shell').before(offeredRow.element);
  const chat=require('real/agent-change')({links:host.agents,saved:cfg.real?.session,fork:cfg.real?.fork,former:cfg.real?.former,leaving:cfg.real?.leaving,offered:cfg.real?.offered,unsent:cfg.real?.unsent,children:cfg.real?.children,state:st,project:()=>{
    const item=window.frameElement?.topic,projects=window.demo.projects,[place]=item&&projects?.around(item)||[];
    return place&&projects.sharedId(place.id);
  },terminals:{name:()=>window.demo.projects?.id()?.match(/^.{36}$/)?.[0],get:()=>cfg.terminals,set(value){cfg.terminals=value;host.save(window,cfg)}},clock,pictures,transcripts,limits:agentLimits,ui:{
    changed:showReal,
    stored(){extensions.emit('entries');host.changed(window)},
    kept:()=>save(),
    commands:()=>extensions.emit('commands'),
    terminals(){extensions.emit('terminals');host.changed(window)},
    failed:text=>toast(text),
    openAgent:id=>appSettings.open('agent-'+id),
    // An agent that is not on this computer tells no models. The window offers to install it.
    async unprepared(text,agent){if(!await agentSetup?.lacks(st.machine,agent))toast(text)},
    agentChanged,notMoved:agentNotMoved,
    linesAround:linesOfTalk,posted:text=>keptRecordings.sent(text),talkOf,
    place:placeOffered,offered(){showOffered();save();host.changed(window)},
    moved(){renderSessionInfo();gitBranch.look();save()},
    connected:error=>status(error?.message,error&&[['Try again',()=>meetHost(start)]]),
  }});
  showOffered();
  modelCatalog.list=agent=>agent.entries;
  modelCatalog.find=key=>pickedAgent().entries?.find(model=>model.key===key)??{key,id:key};
  modelCatalog.recent=({id,entries=[]})=>require('models/recent').recent(id,entries);
  meetHost(start);
  // The chat shows whole minutes of silence.
  setInterval(()=>{
    chat.lookAtSilence();
    // Without a session the agent can know nothing about its limits.
    if(chat.usage()&&!chat.conversation.exited)agentLimits.learn();
  },5000);
  // A deleted chat no longer listens.
  window.addEventListener('pagehide',host.agents.watchMachines(showMachines));
  window.addEventListener('pagehide',host.agents.watchShells(chat.terminals.look));
  window.addEventListener('pagehide',chat.login.watch(host.agents.watchNews));
  window.addEventListener('pagehide',agentLimits.close);
  window.addEventListener('pagehide',()=>chat.leave({}));
  return chat;
}
// The text of an extension never takes the place of what the user wrote or says.
function placeOffered(text){
  const own=draftEditor.markdown().trim();
  // Another window of this chat was faster.
  if(own===text.trim())return true;
  if(own||speechMode)return false;
  addToMessage(text);
  toast('An extension wrote this text');
  return true;
}
// The first entry is this computer. The machine of a saved chat can be unknown to Circus Core by now.
function showMachines(){
  const known=host.agents.machines(),isKnown=st.machine===MACHINES[0].id||known.some(({name})=>name===st.machine);
  const far=isKnown?known:[...known,{name:st.machine,problem:'Not in Circus Core'}];
  MACHINES.splice(1,Infinity,...far.map(({name,problem})=>({id:name,name,off:!!problem,desc:problem??''})));
  for(const {name} of far)HARNESSES[name]??=[]
}
// start: the choices that the chat opened with.
async function meetHost(start){
  const {machine}=st,link=host.agents.on(machine),own=meeting={},isHere=machine===MACHINES[0].id;
  const showUpdate=require('real/core-notice')({agents:host.agents,line:$('status'),status,isShown:()=>own===meeting&&isHere});
  window.addEventListener('pagehide',link.watch(()=>{
    if(machine!==st.machine)return;
    showRealAgents();showUpdate();
  }));
  const again=()=>meetHost(start);
  function fail(error,retry){
    if(own!==meeting)return;
    host.opened(window);
    status(error.message,[['Try again',()=>{status('');retry()}]]);
  }
  // The page connects to this computer for all chats, and tries again by itself. This chat can open after a try that failed.
  const tryAgain=isHere?host.agents.connect:again;
  if(link.failure())fail(link.failure(),tryAgain);
  for(let isOpen=false;!isOpen;){
    try{await link.opened;isOpen=true}
    catch(error){
      fail(error,tryAgain);
      if(!isHere)return;
    }
    // Meanwhile the user chose another machine.
    if(own!==meeting)return;
  }
  status('');
  try{await openReal(start)}catch(error){fail(error,again)}
  showUpdate();
}
function chooseMachine({id}){
  Object.assign(st,{machine:id,folder:'~',from:'user'});
  status('');
  showConnection();
  meetHost();
}
const answerField=changed=>require('editor/answer-field')({draftEditor,composerIcon,textIcon,autoGrow,changed,voice:voiceNotes,tools:messageTools});
// Fails when the message did not arrive. Until then the chat stays, because the user can need the place of a failed one.
// stays: also after that. queued(): the agent works, and the message waits for it in the list above the field.
async function writeToAgent(text,{stays=false,queued}={}){
  if(!cfg.live)return noAgent();
  const id=crypto.randomUUID();
  let hasArrived=false;
  const arrive=()=>{
    if(!hasArrived&&!stays)followLatest($('chat'));
    hasArrived=true;
  };
  restoreChat();
  agentTurn.wake();
  if(stays)holdPlace($('chat'));
  await real.send(text,{id,returns:false,sent(){
    if(!real.conversation.isQueued(id))return;
    arrive();
    queued?.();
  }});
  arrive();
}
const noAgent=async()=>{throw new Error('This chat is a demo without an agent.')};
// A new chat comes into the sidebar with its first message.
function chatId(){return window.frameElement?.topic?.id}
// A chat without an agent keeps the data of extensions until it closes.
const demoData=[],demoEntries={
  entries:type=>demoData.filter(entry=>entry.type===type).map(({data})=>data),
  entriesOf:type=>demoData.filter(entry=>entry.type===type),
  async addEntry(type,data){demoData.push({type,data,id:crypto.randomUUID(),time:Date.now()});extensions.emit('entries')}
};
const terminalSamples=!cfg.live&&require('terminal-samples/index')({title:cfg.title,clock,changed:()=>extensions?.emit('terminals')});
// Every chat has the built-in extensions. Those of the machine need the agent host.
const extensions=require('extensions/index')({
  builtIn:require('extensions/built-in'),
  list:()=>cfg.live?host.agents.extensions():[],
  isOn:extensionSwitches.isOn,
  places:{'end-of-chat':$('extensionViews'),'top-of-chat':$('chatTop')},errors:$('extensionErrors'),
  chat:!cfg.live?{isDemo:true,get id(){return chatId()},agent:()=>st.harness,folder:()=>st.folder,...demoEntries,send:noAgent,write:noAgent,tell:async()=>{},readPicture:noAgent,readFile:async()=>null,terminals:terminalSamples,commands:()=>[],showStep,showPlace,loadOlder:async()=>false,answers,readOlderAnswers:async()=>({answers:[]}),showAnswer}:{
    isDemo:false,get id(){return chatId()},agent:()=>st.harness,folder:()=>st.folder,
    entries:type=>real?.entries(type)??[],entriesOf:type=>real?.entriesOf(type)??[],
    addEntry:(type,data,extra)=>real.addEntry(type,data,extra),commands:()=>real?.commandsNow()??[],
    tell(from,text){agentTurn.wake();return real.tell(from,text)},
    send(name,type,data){agentTurn.wake(turns.at(-1));return real.sendData(name,type,data)},
    write:writeToAgent,
    readPicture:file=>real.readPicture(file),
    async readFile(path){
      const {disk}=fileParts,found=await disk.find(path);
      return found&&!found.folder?disk.blob(found.path):null;
    },
    terminals:{list:()=>real?.terminals.list()??[],output:id=>real.terminals.output(id),attach:(id,screen)=>real.terminals.attach(id,screen),start:id=>real.terminals.start(id),stop:id=>real.terminals.stop(id)},
    showStep,showPlace,loadOlder:loadOlderPart,answers,readOlderAnswers,showAnswer
  },
  kit:{
    icon:composerIcon,textIcon,agentIcon:require('agents/icon').harnessIcon,goto:ICONS.goto,down:require('find-icons').arrow('down'),cross:require('cross').cross,chevron,answerField,textField,
    toast,esc,clock,
    chevron:require('chevron').chevron,
    /** The inside of a button that shows a choice, see settings/pick.js. */
    pickValue:require('settings/pick'),
    /** Examples of the values of a setting, see settings/examples.js. */
    examples:require('settings/examples').createExamples,
    /** A form inside a section of Settings. The function it returns ends the step. */
    settingsStep:appSettings.step,
    /** A field for a number, see number-field.js. */
    numberField:require('number-field').createNumberField,
    /** The tabs of a row, see tabs/look.js. */
    tabs:require('tabs/look'),
    /** The address of a picture with the numbers of its comments: (picture, [{anchor:{number, x, y}}]), x and y as fractions. */
    markedPicture,
    /** The time line and the buttons of a sound, as in Files, see sound-controls.js. */
    soundControls,
    /** Opens a menu, see Pop in kit.js. place() finds its place again after its content changed. */
    menu(options){
      Pop.open(options);
      const {anchor}=options,isOpen=()=>Pop.isOpen()&&Pop.anchor===anchor;
      return {isOpen,place(){if(isOpen())Pop.position()},close(){if(isOpen())Pop.close()}};
    },
    /**
     * Opens the menu for a choice from many, see choice-menu.js: {anchor, closed, ...}. closed(): the user left it without
     * a choice. Returns {update(problem)}: another row sounds now, or none for this reason.
     */
    choose({anchor,closed,...options}){
      const view=choiceMenu(options);
      Pop.open({anchor,align:'right',view,onClose:closed});
      return {update(problem){if(Pop.isOpen()&&Pop.view===view)view.update(problem)}};
    },
    /** A card that folds, or one with such cards on it, see cards.js. */
    card:require('cards').createCard,
    /** A row above the message field that opens, see field-row.js. */
    fieldRow:require('field-row').createFieldRow,
    /**
     * For an element that draws only a part of its lines, such as a terminal: how the search in its tab reads them.
     * lines() gives all of them. show(line, stays) brings the one with this number, or with `stays` only finds it, and
     * resolves with its element.
     */
    searchable:require('panel-find/parts').registerLines,
    /** The HTML of a row as in the page of a new tab: {name, icon, facts}. */
    row:row=>require('panels/new-tab').rowHtml(row,composerIcon),
    markdown:draftEditor.render,
    /** The row of a message that came from outside of the turn, and the start of its text, see message/from-agent.js. */
    messageRow:require('message/from-agent').rowHtml,startOf:require('message/from-agent').startOf,
    /**
     * A text of the agent, drawn as an answer in the chat is. place: {machine, folder} of its chat, when it is another one.
     * open({path, line}): shows a file that a link names. A text in the chat needs none.
     */
    answer:(text,place,open)=>drawAnswer(text,{place,open}),
    /** Shows a file of the chat in a text, as a picture, a page or its first lines. */
    file(path){
      const box=Object.assign(document.createElement('div'),{innerHTML:embeds.placeOf(path)});
      embeds.paint(box);
      return box.firstElementChild;
    },
    /** The files, quotes and links in a text of the agent, see embeds/named.js. */
    named:require('embeds/named')(draftEditor.renderAnswer),
    fileName:file=>host.images?.get(file)?.name,
    copy,
    /** save(name, blob): saves a file into the folder for exports, see save-file.js. */
    save:require('save-file'),
    /** zip([{name, content}]): resolves with an archive, see zip.js. */
    zip:require('zip'),
    split:options=>require('panels/content-split')({...options,zoom:paneZoom}),
    /** Views with tabs that the user can move and split, see workspace/panes.js. */
    panes:options=>require('workspace/panes')({...options,zoom:paneZoom})
  },
  repaint(){turns.forEach((turn,i)=>{if($('chat').children[i]?.turn===turn)renderTurn(turn,i)});pieces?.show(turns);followColumns()},follow:()=>followColumns(),
  command:words=>host.agents.command(words),
  toMessage:addToMessage,changed:()=>host.changed(window),openSettings:()=>appSettings.open('extensions')
});
draftEditor.blocks=extensions.blocks;
messageParts.add({has:()=>false,take(){},drawn(){extensions.emit('answers')}});
messageFooters=extensions.footers;answerEntries=extensions.answerEntries;
extensionSwitches.watch(extensions.sync);
if(cfg.live)window.addEventListener('pagehide',host.agents.watch(extensions.sync));
// Goes below what the user wrote, wherever the caret stands. The focus stays where it is.
function addToMessage(text){draftEditor.append(text)}
// The files at the start of a message and its text.
function splitFiles(value){
  const files=[];
  const text=value.replace(/^(?:!\[[^\]]*\]\(attachment:[^)]+\)\s*)+/,shelf=>{files.push(...shelf.match(/attachment:[^)]+/g));return ''});
  return {text,files};
}
// No agent has this message. Its text and its files go back to the message field, after what the user wrote since then.
function takeBack({value}){
  const {text,files}=splitFiles(value);
  if(files.length)draftEditor.attach(files);
  if(text)addToMessage(text);
}
async function openReal(start){
  const agents=host.agents.on(st.machine).agents(),installed=agents.some(({id})=>id===st.harness);
  // An earlier chat stays with its agent, also when the user removed it. Its session means nothing to another one.
  if(!installed&&!cfg.real)st.harness=agents[0].id;
  if(!cfg.real){
    real.prepare(installed?start:undefined);
    // A new chat has no session to wait for.
    host.opened(window);
    return showRealAgents();
  }
  // Our history shows at once. The clown stands only for a session that it does not know.
  const shown=hasHistory=>{
    if(hasHistory)showReal();
    else{busy(true);showOpening(true)}
  };
  try{await real.restore({updatedAt:cfg.real.updatedAt,asleep:agentTurn.asleep(),choice:cfg.real.choice,shown})}
  // The line below the chat says why.
  catch{return}
  finally{
    if($('main').classList.contains('opening')){showOpening(false);busy(false)}
    host.opened(window);
  }
  delete cfg.real.updatedAt;delete cfg.real.choice;
  context(!isUserElsewhere());
  showRealAgents();showReal();
}
// The host can answer late. Meanwhile the user can be in a menu of the sidebar or in a panel, and the focus stays there.
function isUserElsewhere(){
  const {frameElement}=window,around=frameElement?.getRootNode().activeElement;
  const isTaken=(element,own)=>!!element&&element!==own&&element!==element.ownerDocument.body;
  return isTaken(around,frameElement)||isTaken(document.activeElement,$('input'));
}
// The host has the whole conversation of this earlier session by now, see open-session/index.
async function continueReal({id,title}){
  cfg.real={session:id};cfg.title=title;
  // The line below the chat says why.
  try{await real.adopt(id)}catch{}
  context();showRealAgents();showReal();save();
}
// A new chat with the conversation up to this place. It stands next to this one, which does not change.
function openFork({turns:count,chat,...place}){
  save();
  const {former,...agent}=chat??{};
  const stored={state:{...cfg.state,...agent},...(real?{real:{fork:place,former}}:{history:structuredClone(turns.slice(0,count))})};
  const {projects}=window.demo;
  if(projects?.fork)projects.fork(stored);
  else host.open({...stored,title:'Fork: '+cfg.title});
}
const forkPlace=(turn,...answer)=>real?real.forkPlace(turn,...answer)
  :turn.working||turn.waits?{problem:'Fork is possible when the answer is complete'}:{turns:turns.indexOf(turn)+1};
const forkButton=require('message/fork')({icon:textIcon('branch'),esc,find:forkPlace,open:openFork});
// The agent goes back to before a message of the user and gets another one in its place.
async function editMessage(turn,value){
  if(real){
    await real.edit(turn,value);
    return followLatest($('chat'));
  }
  cancelRun();heldRun=undefined;st.queue=[];
  turns.splice(turns.indexOf(turn));
  send(value);
}
// A message that the agent told again names its files on the machine. They go back to the shelf of the field.
async function readMessage(row){
  const {isPlace}=require('message/attached-file');
  let {text,files}=splitFiles(wordsOf(row)),match;
  while((match=/^!\[([^\]\n]*)\]\(<([^>\n]*)>\)\s*/.exec(text))&&isPlace(match[2])){
    const [line,name,path]=match,blob=await fileParts.disk.load(path).then(file=>file.blob,()=>{});
    // The file is away. Its line stays in the text, and the agent gets it as before.
    if(!blob)break;
    files=[...files,draftEditor.attachFile(new File([blob],name,{type:blob.type}))];
    text=text.slice(line.length);
  }
  return {text,files};
}
function createQueueList(){
  const actions=real?real.queue:demoQueue;
  return require('queue/list')({element:queued,createField:answerField,split:splitFiles,actions,
    icons:{answer:composerIcon('done'),message:composerIcon('prompt'),now:textIcon('send-now'),edit:textIcon('draw-pen')},
    wordsOf:text=>nameRecordings(text),
    draw(place,texts){
      place.innerHTML=draftEditor.render(texts.join('\n\n'));
      // With a mark between them, each recording keeps its own player.
      pieces?.play(place,texts.length>1&&pieces.isOnlySound(texts)?texts.join('\n\n'):'');
    },
    state:()=>({entries:pieces?.group(st.queue)??st.queue.map(entry=>[entry]),removed:actions.removed(),
      isPaused:!!st.paused&&!st.running,isCompacting:!!compaction,isWorking:st.running}),
    lost(text,error){
      if(text)takeBack({value:text});
      toast(error.message);
    },
    leave:()=>draftEditor.focus()});
}
const editButton=require('message/edit')({icon:textIcon('draw-pen'),createField:answerField,
  find:row=>real?real.editPlace(messagesOf(row)[0]):{},read:readMessage,
  send:editMessage,shown:element=>require('reveal').reveal(element,element,{hold:true})});
const exports=require('export/index')({
  ask:dialog,toast,chat:()=>({title:cfg.title,agent:HH().name}),
  read:{describe:call=>describeStep(call),senderOf:message=>senders.of(message).name,timeOf:(turn,item)=>item.at??turnTime(turn,item.rt??item.t),wordsOf:exportedWords},
  shown:()=>({turns,before:real?.conversation.before}),readOlder:place=>real.readOlder(place),
  writePage:require('export/page')({
    drawMessage:(text,turn)=>draftEditor.render(text)+historyShots(turn),drawAnswer:text=>draftEditor.renderAnswer(text),
    files:()=>({disk:fileParts?.disk,project:st.folder})
  })
});
function exportedWords(turn){const text=messageText(turn);return nameRecordings(transcripts?.withWords(text)??text)}
const moreButton=require('message/more')({turnsOf:messagesOf,exports,
  textsOf:(turn,places)=>places.map(place=>place==='reply'?turn.reply:turn.responses[place.slice(1)]?.text).filter(Boolean)});
function startRealWith(choice){
  real.changeAgent(st.harness,choice);
}
function showRealAgents(){
  if(!real)return;
  const agents=real.harnesses();
  HARNESSES[st.machine].splice(0,Infinity,...agents);
  require('agents/icon').setAgents({harnesses:agents});
  $('agent').textContent=pickedAgent().name;
  $('folder').querySelector('.path').textContent=st.folder;
  renderComposer();
}
// Whether the core put the agent to sleep or another message woke it, until the row in the sidebar knows it.
let rests;
function followRest(conversation){
  if(conversation.rests===undefined)return;
  rests=conversation.rests;
  conversation.rests=undefined;
  if(agentTurn.asleep()!==rests)agentTurn.sleep(rests);
}
function takeRest(){const known=rests;rests=undefined;return known}
// Whether the page can go while the agent sleeps, because a new page shows the same. What the user wrote, chose or reads stays.
function canUnload(){
  if(!real||!agentTurn.asleep()||launch||connecting||speechMode||st.queue.length||real.isSendingFiles()||$('chat').follow===false)return false;
  const {text,attached,refs,quoted,waits,fields,answer}=window.demo.draft();
  return !(text||attached?.length||refs?.length||quoted||waits||fields?.hasFiles||answer)
    &&!messageParts.snapshot([],[])?.some(mark=>!mark.sent)
    &&!real.terminals.list().some(({isRunning})=>isRunning)
    &&(!panels||panels.comesBack());
}
function showReal(){
  const {conversation}=real;
  // Another agent shows its own list.
  ({turns}=conversation);
  followRest(conversation);
  st.queue=conversation.queue;
  st.paused=conversation.paused;
  st.running=conversation.isBusy();
  showRealCompaction(conversation.compaction);
  chooseAfterCompaction();
  // A chat keeps its name when it gets another agent.
  // No state: the played agents tell no title, see checks/chat-name.test.mjs.
  if(conversation.title&&!cfg.real?.former?.length)chatName.hear(cfg,conversation.title);
  if(launch)return renderComposer();
  isBehind=isOutOfSight()&&st.running&&!!$('chat').childElementCount;
  if(!isBehind)drawReal(conversation);
  const returned=conversation.returned.splice(0);
  if(returned.length){messageParts.returned(returned);returned.forEach(takeBack)}
  host.changed(window);
}
// Many agents work at the same time in chats behind the one that the user sees. Drawing each of their steps there takes
// the whole time of the page, so such a chat draws all of them when it comes to the front or when its agent stops.
let isBehind=false;
const isOutOfSight=()=>!!window.frameElement?.hidden;
function comeToFront(){if(isBehind)showReal();chatTasks?.comeToFront();chatMemory?.comeToFront()}
const planRows=require('plan/rows')({element:$('plans'),icon:composerIcon,draw:text=>drawAnswer(text)});
const progressOf=require('plan/progress');
let agentPlans=[],wasRunning=false,oldSteps='';
// The steps that the agent keeps in Circus take the place of its own plan. Finished ones leave when new work begins, as a
// finished plan does. The row of a task is always there, also without steps.
function paintPlans(){
  const own=chatTasks?.plan(),task=chatTasks?.task(),steps=JSON.stringify(own?.entries);
  if(st.running&&!wasRunning&&own&&progressOf(own).isFinished)oldSteps=steps;
  wasRunning=st.running;
  const isNew=own?.entries.length&&steps!==oldSteps;
  const [first,...others]=isNew?[own]:agentPlans.length?agentPlans:task?[own]:[];
  planRows.paint(first?[{...first,task},...others]:[],st.running);
}
function drawReal(conversation){
  agentPlans=conversation.plans.list();
  paintPlans();
  olderTurns.show(turns,render);
  redraw(conversation.redrawn.splice(0));
  showLines(conversation.lined.splice(0));
  // An answer can go on in its turn after the next message.
  const shown=$('chat').childElementCount;
  redraw(turns.slice(Math.max(0,shown-2),shown-1));
  render();
  subagentView.draw();
  olderTurns.fill();
}
// The replay changed turns that the chat already shows.
function redraw(changed){
  for(const turn of changed){
    const i=turns.indexOf(turn);
    if($('chat').children[i]?.turn===turn)renderTurn(turn,i);
  }
}
// A line belongs to work that is over, also far above the last turn.
function showLines(steps){
  turns.forEach((turn,i)=>{
    const has=step=>turn.tools.includes(step)||turn.thoughts.includes(step);
    if(i<$('chat').childElementCount&&steps.some(has))renderTurn(turn,i);
  });
}
function showRealCompaction(active){
  if(!active){compaction=undefined;return}
  if(compaction?.active===active)return;
  const at=clock.now()-(Date.now()-active.at);
  compaction={active,turn:turns.at(-1),reason:active.facts.reason,started:at,time:stampFor(active.at)};
}
// The user chose a model that needs a smaller chat: {model, from, turn, before}. It waits for the end of the compaction.
let modelAfter;
const lastCompaction=from=>turns.slice(turns.indexOf(from)).findLast(({compactions})=>compactions?.length)?.compactions.at(-1);
function compactRealFor(model){
  const turn=turns.at(-1),own=modelAfter={model,from:st.model,turn,before:lastCompaction(turn)};
  // The agent answers the command before it compacts, so only a failure to send it counts here.
  real.compact({returns:false}).catch(error=>{
    if(modelAfter===own)modelAfter=undefined;
    toast(error.message);
  });
}
function chooseAfterCompaction(){
  if(!modelAfter||real.conversation.compaction)return;
  const {model,from,turn,before}=modelAfter,result=lastCompaction(turn);
  // Without a result, only a new message or another conversation ends the wait.
  if(result===before&&turns.at(-1)===turn)return;
  modelAfter=undefined;
  const isSmaller=result!==before&&turns.includes(turn)&&!result.error&&!result.cancelled;
  // The user can choose another model meanwhile.
  if(isSmaller&&st.model===from)chooseModel(model,false);
}
function launchReal(own,turn){
  const begin=()=>{
    if(launch!==own)return;
    clearLaunchTimers();delete turn.launch;launch=null;busy(false);
    endWork();
    real.send(turn.user,{turn});
  };
  const take=()=>{
    if(launch!==own||!work)return;
    // The session is new.
    save();
    return chatTasks.take(work.number);
  };
  real.open().then(take).then(begin,error=>{
    // The chat keeps the message and shows the way to the login.
    if(launch===own&&require('real/login-needed').isLoginError(error)){real.login.keepDraft(own.saved,turn.user);return begin()}
    if(launch!==own)return;
    clearLaunchTimers();
    work?.ended();
    failLaunch(error.message);
    $('retryLaunch').focus();
  });
}
// isArchived: nobody tried to start the agent, because the chat was in the archive.
function failLaunch(error,isArchived=false){
  Object.assign(launch,{phase:'failed',error,isArchived});turns.at(-1).launch='failed';
  render();
}
function restartReal(){
  real.restart().then(()=>status(''),error=>status(error.message)).finally(()=>{
    disconnected=false;busy(false);restarting.hide();showReal();
  });
}
async function sleepReal(){
  const stops=real.sleep();
  // The row in the sidebar must not see the work any more, or it wakes again.
  showReal();
  try{await stops}
  catch(error){
    agentTurn.sleep(false);
    toast(`The agent still runs: ${error.message}`);
    throw error;
  }
}
function wakeReal(){
  agentTurn.wake();
  // The line below the chat says why it failed.
  real.open().catch(()=>{});
  showReal();
}
function saveReal(){
  // It is only for the start of this page. After that the agent can wake.
  delete cfg.asleep;
  const own=real.save();
  if(own)cfg.real={...cfg.real,...own};
  // The agent keeps the turns, so only the comments on files and pages are here. A sent one stays sent.
  cfg.annotations=messageParts.snapshot([],[])?.filter(mark=>mark.artifact)??cfg.annotations;
  cfg.state={...cfg.state,...real.agent(),folder:st.folder,machine:st.machine};
  host.save(window,cfg);
  // The session can be new.
  chatTasks?.moved();chatMemory?.moved();
}
