function phase(){
  const t=turns.at(-1),statusText=$('status').textContent;
  if(draftEditor.active()&&home)return 'Markdown editor';
  if(speechMode)return $(speechMode==='voice'?'call':'dictation').querySelector('.note').textContent||'Recording';
  if(launch)return {connect:'First send',starting:'Starting agent',sending:'Sending',failed:'Launch failed'}[launch.phase];
  if(disconnected)return 'Restarting';
  if(connecting)return statusText.startsWith('Connected')?'Sending':'Connecting';
  if(home)return statusText.startsWith('Connection timed')?'Launch failed':$('input').value?'Draft':'Start';
  if(t?.fault)return t.fault==='exit'?'Agent exited':'Connection lost';
  if(t?.waits)return t.waits.answers?'Waiting for answer':'Waiting for permission';
  if(t?.quiet)return 'Silent';
  if(compaction)return 'Compacting';
  if(t?.notice==='Stopped.'&&!t.compactions?.length)return 'Stopped';
  if(t?.thinking)return 'Thinking';
  if(t?.streaming)return 'Streaming';
  if(!st.running&&replayIndex>=0)return 'Next message';
  if(st.running)return t?.tools.at(-1)?.name||'Message sent';
  return 'Complete';
}
function snapshot(){return {machine:st.machine,folder:st.folder,harness:st.harness,model:st.model,level:st.level,from:st.from,next:st.next,...real?.agent()}}
function nextEvent(){
  clock.step();
}
function restoreFocus(){
  if(document.activeElement!==document.body)return;
  if($('retryLaunch'))$('retryLaunch').focus();
  else draftEditor.focus();
}
function showRecents(){
  Pop.close();
  mainMenuButton().click();
  Pop.showChild(Pop.items.findIndex(i=>i.submenu===recentMenu));
}
// The chat comes out of the archive.
function restoreChat(){window.demo.projects?.restore(chatId())}
const chatFind=panels&&require('chat-find')({
  main:$('main'),area:$('chat'),button:$('findChat'),restoreButton:$('restoreChat'),turns:()=>turns,history:real,
  showChat:()=>panels.showChat(),focusDraft:()=>draftEditor.focus(),toast,
  searchAll:text=>window.demo.projects?.searchAll(text),restore:restoreChat
});
require('chat-text-menu')({chat:$('chat'),copy,copyIcon:textIcon('copy'),find:chatFind});
const phone=panels&&require('phone/chat')({main:$('main'),chatHeader:$('chatHeader'),panelHeader:$('panelHeader'),title:$('paneTitle'),toggle:$('actToggle'),panels,isHome,composerIcon});
window.demo={
  phone,
  composerIcon,textIcon,textField,wordsOnly,copyIcon:textIcon('copy'),version:()=>updates.state()?.version,
  showSize,windowControls,zoom,projects:null,look:chatLook,showLook(){titleSettings?.paint();senders.update();paintClown()},showOwner(){showOwner?.();senders.update()},createProjects:options=>require('sidebar')({...options,extensionSwitches,folders:folderSource,agents:agentSource,harnesses:Object.values(HARNESSES).flat()}),
  shortcutCommand:bindings.command,
  panelTabs:()=>panels?.closed,
  ...(panels&&{setTextWidth:widths=>textWidth.set(widths)}),
  focusDraft:()=>require('panels/alone')&&panels?panels.focus():draftEditor.focus(),showFound:id=>showFound(id),find:chatFind,panelFind:panels?.search,heldTab:panels?.held,
  // The chat gets its name when the agent runs. Until then it is a new chat with a known agent.
  sessionInfo:()=>home&&!st.clown?null:{title:launch?'':cfg.title,harness:real?.agent().harness??st.harness,launching:!!launch},
  agent:currentAgent,terminals:()=>real?.terminals.list()??[],logo:require('circus').logo,
  openSettings:(id,place)=>place?appSettings.openAt(id,place):appSettings.open(id),paintSettings:appSettings.paint,pages:windowPages,openPage:(name,id)=>extensions.openPage(name,id),write:writeToAgent,meetWindow(halves){extensions.meetWindow(halves);markHome()},updates,
  // With the tree, one troupe serves the rows and the chat. The tree comes later than the chat, so that of the chat has to
  // stop then. Two motions of one icon also cost much more: the browser draws the whole page again for each frame.
  perform:paused=>agentTurn.perform(paused||!!window.demo.projects),
  simulateAgent:event=>agentTurn.simulate(event),
  get tasks(){return chatTasks},get memory(){return chatMemory},get instructions(){return instructionNotes},
  // For the menu of the chat in the sidebar.
  stop,rename,resetName,toast,restart:()=>{if(!connecting)restart()},
  // Resolves when the agent is gone.
  async sleep(){
    stop();agentTurn.sleep(true);
    if(real)await sleepReal();
  },
  takeRest,canUnload,
  // The agent starts without a message, as after one.
  wake:()=>real&&wakeReal(),
  // The microphone stays with the chat on the screen. The agent works on, and what the user sent still arrives.
  leave(){if(speechMode&&!keepsTake())leaveSpeech();voiceNotes.leave();windowPages.leave()},
  isSendingFiles:()=>!!real?.isSendingFiles(),
  // The window shows this chat from now on.
  comeToFront,
  // With what the user typed in the views of extensions and in a question of the agent.
  draft:()=>({...(launch?{...launch.saved,...(launch.phase==='failed'&&{waits:{text:turns.at(-1).user,error:launch.error,isArchived:launch.isArchived,work:work&&{number:work.number,name:work.name}}})}:real?.login.draft()??draftEditor.snapshot()),fields:extensions.snapshot(),answer:agentTurn.form.save()}),
  // waits: {text, error, work} of a message that no agent has yet, because the login is missing or the agent did not start.
  // isArchived: the user can look at the chat there, and nothing goes out.
  restoreDraft({fields,answer,waits,...draft},isArchived){
    extensions.restore(fields);agentTurn.form.restore(answer);
    if(waits&&real&&home)launchWith(waits.text,draft,isArchived?{error:'The chat was in the archive',isArchived:true,...waits}:waits);
    else draftEditor.restore(draft);
  },startWith,startWork,begin(text){if(!home)return;addToMessage(text);begin()},takeDraft:draftEditor.take,
  takeComment(id,comment){savedMarks.take(id,comment);contents.refresh();save()},
  simulate,variant,palette,showRecents,searchSessions,home:()=>home,examples,clock,phase,nextEvent,snapshot,render,restoreFocus};
if(cfg.review)preview(cfg.review);
if(cfg.replay){
  delete cfg.replay;
  recordedTurn(0);
}
const changes=new MutationObserver(()=>{window.demo.perform(host.paused);host.changed(window)});
changes.observe(document.body,{subtree:true,childList:true});
// What the other listeners of this event clear away is no news: the window cannot read a page that closes.
window.addEventListener('pagehide',()=>changes.disconnect(),{capture:true});
$('input').addEventListener('input',()=>host.changed(window));
host.changed(window);
