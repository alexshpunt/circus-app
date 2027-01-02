// The browser uses its original simulated desktop. Only the installed host has this origin, and a state of Circus Prototype
// simulates it.
if((location.origin==='https://runner.invalid'||window.isState) && window.chrome?.webview){
  const bridge=window.chrome.webview;
  const post=(type,data={})=>bridge.postMessage({type,...data});
  const {open:openFrame,save:saveFrame,caption,changed}=runner;
  let main, soon=0, reviewId=0, deferred=false, takeAgentMessage, memory, firstWindow, loaded=false, startState=null;
  // Each window asks for the agents again after a reload.
  const agentTransport={
    post(message){post('agents',{message})},
    listen(take){takeAgentMessage=take;post('agents',{message:{op:'join'}})}
  };
  // An app from before the agents on Windows still opens and tells what is missing.
  const tellMissing=()=>queueMicrotask(()=>takeAgentMessage({op:'unavailable',message:'Circus runs the agents in WSL and did not find it. Install WSL and start Circus again.'}));
  const noAgents={
    post({op}){if(op==='connect')tellMissing()},
    listen(take){takeAgentMessage=take;tellMissing()}
  };
  // The real web pages lie above this one. Each browser tab talks to its page through a number.
  function connectPages(){
    const tabs=new Map();
    let last=0;
    return {
      // The script that finds the marked places inside each page.
      prepare(source){post('page',{id:0,op:'script',source})},
      connect(take,id=++last){
        tabs.set(id,take);
        return {
          id,
          post(op,data){post('page',{id,op,...data})},
          close(){tabs.delete(id);post('page',{id,op:'close'})}
        };
      },
      receive({id,event,...data}){tabs.get(id)?.(event,data)},
      openOutside(url){post('outside',{url})}
    };
  }
  // Questions to a service of the app: the passwords, of which the page gets sites and usernames only, the databases
  // of the extensions, the folder dialog of Windows, and the folder for exports.
  function connectService(type){
    const asked=new Map();
    // An answer from before a reload finds no question.
    let last=Date.now();
    return {
      ask(op,data){
        return new Promise((resolve,reject)=>{
          asked.set(++last,{resolve,reject});
          post(type,{id:last,op,...data});
        });
      },
      receive({id,result,error}){
        const question=asked.get(id);
        asked.delete(id);
        if(error)question?.reject(new Error(error));
        else question?.resolve(result);
      }
    };
  }
  // The recorder is a process of the app. It tells the power of the sound that it hears, for the wave.
  function connectRecordings(){
    const {ask,receive}=connectService('recordings');
    let heard={};
    return {
      ask,
      address:name=>'https://runner.invalid/recordings/'+name,
      power:name=>heard.name===name?heard.power:0,
      receive(data){if('power' in data)heard=data;else receive(data)}
    };
  }
  const hasFiles=draft=>!!(draft?.attached?.length||draft?.refs?.length||draft?.fields?.hasFiles);
  function* chatsWithFiles(){
    for(const [frame,session] of frames){
      const chat=api(frame),draft=chat?.draft(),sending=chat?.isSendingFiles();
      if(hasFiles(draft)||sending)yield {name:frame.topic?.name||session.title||'New chat',draft,sending};
    }
  }
  const hasAttachments=()=>!chatsWithFiles().next().done;
  const isKept=c=>!c.synthetic&&!c.review&&c.title&&(c.history||c.real);
  Object.assign(runner,{
    native:true,
    updates:connectUpdates(request=>post('update',request)),
    open(session={},simulate){
      // A review is a throwaway view, not another app window.
      if(session.review)return openFrame({...session,id:--reviewId});
      if(session.id)return this.openRecent(session.id);
      post('open',{session,simulate});
    },
    openRecent(id){
      if(frames.get(main)?.id===id)return select(main);
      if(id<0)return openFrame({id});
      post('recent',{id});
    },
    clear(){post('clear')},
    save(w,c){
      saveFrame(w,c);
      if(isKept(c))post('save',{session:c});
    },
    caption(w,title){
      caption(w,title);
      const c=this.config(w);
      if(c&&!c.synthetic&&!c.review&&c.title&&c.title!==historyList.get(c.id)?.title){
        post('title',{title:c.title});
      }
    },
    changed(w){
      changed(w);
      if(deferred&&!hasAttachments()){
        deferred=false;
        post('refresh');
      }
    },
    // A change of the layout must outlive also a crash, so it does not wait for the next regular copy.
    remember(){
      if(!memory||soon)return;
      soon=setTimeout(()=>{soon=0;memory.remember()},1000);
    },
    // What Circus Core has of this window must not come there again, also after a crash.
    keep(){memory?.remember()},
    minimize(){post('minimize')},
    toggleSize(){post('toggle')},
    drag(){post('drag')},
    close(){post('close')},
  });

  // Capture before Alt+F4 and live reload as well as a click on Close.
  window.captureSession=()=>{
    // Two source edits in a row reload a page that is not complete yet. Its state would replace the real one.
    if(!loaded)return startState;
    memory?.remember();
    // Blob URLs belong to this document. Never restore dangling references.
    deferred=hasAttachments();
    if(deferred)return {deferred};
    return captureWindow();
  };
  // What the next start of the app does not bring back. The app asks before it restarts for an update.
  window.restartLosses=()=>{
    if(!loaded)return null;
    // An app from before 2026-12-28 brings back only the first window.
    if(!memory)return [`The window “${document.title}” closes and does not open again.`];
    const losses=[];
    for(const {name,draft,sending} of chatsWithFiles()){
      if(hasFiles(draft)){
        const files=[...(draft.attached??[]),...(draft.refs??[]).map(ref=>ref.src)];
        const names=files.map(src=>runner.images.get(src)?.name||'attachment');
        if(draft.fields?.hasFiles)names.push('files in an extension');
        losses.push(`The draft in “${name}” is lost, including ${names.join(', ')}.`);
      }
      if(sending)losses.push(`The message being sent in “${name}” loses its attachments.`);
    }
    return losses;
  };
  function captureWindow(){
    const w=main.contentWindow;
    w.save();
    const projects=main.projects?.snapshot();
    if(projects){
      projects.sessions={...main.savedChats};
      for(const [frame,session] of frames){
        // Until a chat has its draft back, its saved state stays.
        if(!session.synthetic||!api(frame)?.projects)continue;
        frame.contentWindow.save();
        projects.sessions[session.id]={session:{...session,state:api(frame).snapshot()},draft:api(frame).draft()};
      }
    }
    return {zoom:api(main.current||main).zoom.percent,state:w.demo.snapshot(),draft:main.topic?.gone?undefined:w.demo.draft(),review:frames.get(active)?.review,projects};
  }
  // A review state is a throwaway view, and the app itself keeps the chat of the window only while it runs.
  function captureForRestart(){
    if(!loaded)return;
    const state=captureWindow(),session=frames.get(main);
    const {projects}=state;
    if(projects)for(const [id,chat] of Object.entries(projects.sessions)){
      projects.sessions[id]={...chat,draft:storedDraft(chat.draft)};
    }
    if(main.topic?.gone)return {zoom:state.zoom,projects};
    return {...state,draft:storedDraft(state.draft),review:undefined,session:isKept(session)?session:undefined};
  }
  // The files of a draft exist only while the page is open.
  function storedDraft(draft){
    return hasFiles(draft)?{attached:[],refs:[],text:'',start:0,end:0,fields:draft.fields,answer:draft.answer}:draft;
  }
  // The app keeps the state only for a reload of the page. So each window stores a copy in the profile of
  // the app, and its projects and chats come back after a restart. The first window has the name without a number.
  const STATE='circus.window';
  const storedWindow=(key=STATE)=>JSON.parse(localStorage.getItem(key));
  // kept: the windows that the app brings back. The numbers of closed ones can be given again.
  function forgetWindows(isGone){
    for(const key of Object.keys(localStorage))if(key.startsWith(STATE+'.')&&isGone(Number(key.slice(STATE.length+1))))localStorage.removeItem(key);
  }
  function createWindowMemory(id,key,capture){
    const REMEMBER_MS=30_000;
    function remember(){
      const state=capture();
      if(!state)return;
      // A full storage must not stop a reload or the closing of the window.
      try{localStorage.setItem(key,JSON.stringify({...state,id}))}
      catch(error){console.error('The window was not stored:',error)}
    }
    setInterval(remember,REMEMBER_MS);
    const stored=storedWindow(key);
    return {remember,restore:stored&&renumber(stored,id)};
  }
  // A chat in a project has the number of its window in its ID, and the app can give another number.
  function renumber({id:old,...state},id){
    const {projects}=state;
    if(!projects||old===id)return state;
    const sessions=Object.values(projects.sessions).map(({session,...chat})=>{
      const own=id+session.id.slice(String(old).length);
      return [own,{...chat,session:{...session,id:own}}];
    });
    return {...state,projects:{...projects,sessions:Object.fromEntries(sessions)}};
  }
  function catalog({entries,hidden}){
    for(const id of historyList.keys())if(id>0&&!entries.some(e=>e.id===id))historyList.delete(id);
    for(const entry of entries){
      const session=historyList.get(entry.id);
      historyList.delete(entry.id);
      historyList.set(entry.id,{...session,...entry});
    }
    cleared.clear();
    for(const id of hidden)cleared.add(id);
  }
  bridge.addEventListener('message',({data})=>{
    if(data.type==='catalog')catalog(data);
    if(data.type==='agents')takeAgentMessage(data.message);
    if(data.type==='update'||data.type==='update_losses')runner.updates.receive(data);
    if(data.type==='update'&&data.deferred)api()?.toast(data.error);
    if(data.type==='page')runner.pages?.receive(data);
    if(data.type==='passwords')runner.passwords?.receive(data);
    if(data.type==='databases')runner.databases?.receive(data);
    if(data.type==='folderDialog')runner.folderDialog?.receive(data);
    if(data.type==='exportFolder')runner.exportFolder?.receive(data);
    if(data.type==='recordings')runner.recordings?.receive(data);
    if(data.type==='superWhisper')runner.superWhisper?.receive(data);
    if(data.type==='locks')runner.locks?.receive(data);
    if(data.type==='feedback')runner.feedback?.receive(data);
    if(data.type==='feedbackState'&&runner.feedback){
      runner.feedback.state=data.state;
      runner.feedback.changed?.();
    }
    if(data.type==='outside')runner.outside?.receive(data);
    if(data.type==='size'){
      runner.maximized=data.maximized;
      for(const f of frames.keys())f.contentWindow?.showSize?.(!data.maximized);
      main?.box?.showSize?.(!data.maximized);
    }
    if(data.type==='start'){
      // Where the agents of this computer run. An older app has them in WSL.
      runner.system=data.system;
      runner.maximized=data.maximized;
      // The prototype without agents simulates them.
      if(data.agents||!reviewBar)runner.agents=connectAgents(data.agents?agentTransport:noAgents,PAGE_VERSION);
      if(data.pages){
        runner.pages=connectPages();
        if(data.outside)runner.outside=connectService('outside');
        // A page can reach Circus Dev before its new Windows host. Older hosts do not reply.
        runner.openFeedback=url=>{
          if(runner.outside)return runner.outside.ask('open',{url});
          runner.pages.openOutside(url);
          return true;
        };
      }
      if(data.feedback)runner.feedback={...connectService('feedback'),state:data.feedback};
      if(data.passwords)runner.passwords=connectService('passwords');
      if(data.databases)runner.databases=connectService('databases');
      if(data.folderDialog)runner.folderDialog=connectService('folderDialog');
      if(data.exportFolder)runner.exportFolder=connectService('exportFolder');
      if(data.recordings)runner.recordings=connectRecordings();
      if(data.superWhisper)runner.superWhisper=connectService('superWhisper');
      if(data.locks)runner.locks=connectService('locks');
      const {id,simulate}=data;
      let {session,restore}=data;
      startState=restore??null;
      // Until its next start, an app from before 2026-12-27 has another number for the first window.
      const {kept}=data,isFirst=id===firstWindow||storedWindow()?.id===id;
      if(data.agents&&(isFirst||kept)){
        if(kept)forgetWindows(other=>!kept.includes(other)&&(isFirst||other===id));
        memory=createWindowMemory(id,isFirst?STATE:STATE+'.'+id,captureForRestart);
        // After a reload the app has the newer state.
        if(!restore&&memory.restore)({session=session,...restore}=memory.restore);
      }
      const current={...historyList.get(id),...session,id};
      if(session?.history)delete current.replay;
      if(restore?.state)current.state=restore.state;
      openFrame(current,simulate);
      main=active;
      main.restoreProjects=restore?.projects;
      main.addEventListener('load',()=>{
        if(restore?.zoom)api(main).zoom.restore(restore.zoom);
        if(restore?.draft)api(main)?.restoreDraft(restore.draft,main.topic?.parked);
        if(restore?.review)reviewBar?.restore(restore.review);
        // Without its projects the page is broken, such as by a source edit. Its state would replace the real one.
        loaded=!!main.projects;
        if(data.crash)main.projects?.offerCrashReport(data.crash);
      },{once:true});
    }
  });
  const seeds=runner.list().reverse().map(({id,title})=>({id,title}));
  firstWindow=Math.max(0,...seeds.map(({id})=>id))+1;
  post('ready',{seeds});
}
