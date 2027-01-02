// The browser uses its original simulated desktop. Only the installed host has this origin, and a state of Circus Prototype
// simulates it.
if((location.origin==='https://runner.invalid'||window.isState) && window.chrome?.webview){
  const bridge=window.chrome.webview;
  const post=(type,data={})=>bridge.postMessage({type,...data});
  const {open:openFrame,save:saveFrame,caption,changed}=runner;
  const shown=createWindowState(openFrame),{isKept,hasFiles,chatsWithFiles,hasAttachments}=shown;
  let soon=0, reviewId=0, deferred=false, takeAgentMessage, memory, firstWindow, startState=null;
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
  // A press on a notification of Windows brings the window to the front and opens the chat.
  function connectNotifications(){
    const {ask,receive}=connectService('notifications'),shown=new Map();
    return {
      receive,
      isCircusInFront:()=>ask('isInFront'),
      // No state: Windows draws it, see checks/notifications.cjs.
      show({key,name,text,open}){shown.set(key,open);return ask('show',{key,title:name,text})},
      press(key){shown.get(key)?.()}
    };
  }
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
      if(frames.get(shown.main())?.id===id)return select(shown.main());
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
    if(!shown.isLoaded())return startState;
    memory?.remember();
    // Blob URLs belong to this document. Never restore dangling references.
    deferred=hasAttachments();
    if(deferred)return {deferred};
    return shown.capture();
  };
  // What the next start of the app does not bring back. The app asks before it restarts for an update.
  window.restartLosses=()=>{
    if(!shown.isLoaded())return null;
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
    if(data.type==='notifications')runner.notifications?.receive(data);
    if(data.type==='notificationPressed')runner.notifications?.press(data.key);
    if(data.type==='front')runner.setFront(data.value);
    if(data.type==='feedback')runner.feedback?.receive(data);
    if(data.type==='feedbackState'&&runner.feedback){
      runner.feedback.state=data.state;
      runner.feedback.changed?.();
    }
    if(data.type==='outside')runner.outside?.receive(data);
    if(data.type==='size'){
      runner.maximized=data.maximized;
      for(const f of frames.keys())f.contentWindow?.showSize?.(!data.maximized);
      shown.main()?.box?.showSize?.(!data.maximized);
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
      if(data.notifications){
        runner.notifications=connectNotifications();
        runner.isFront=data.front;
      }
      const {id,simulate}=data;
      let {session,restore}=data;
      startState=restore??null;
      // Until its next start, an app from before 2026-12-27 has another number for the first window.
      const {kept}=data,isFirst=id===firstWindow||storedWindow()?.id===id;
      if(data.agents&&(isFirst||kept)){
        // The numbers of closed windows can be given again.
        if(kept)forgetWindows(other=>!kept.includes(other)&&(isFirst||other===id));
        memory=shown.remember(id,isFirst?WINDOW_STATE:WINDOW_STATE+'.'+id);
        // After a reload the app has the newer state.
        if(!restore&&memory.restore)({session=session,...restore}=memory.restore);
      }
      shown.open({id,session,restore,simulate,crash:data.crash});
    }
  });
  const seeds=runner.list().reverse().map(({id,title})=>({id,title}));
  firstWindow=Math.max(0,...seeds.map(({id})=>id))+1;
  post('ready',{seeds});
}
