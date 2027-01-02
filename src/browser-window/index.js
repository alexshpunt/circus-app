// Circus in an ordinary browser, with real agents: a tab or a window of the browser is a window of Circus. windows.js does the
// same for the Windows app.
if(window.circusLive){
  // A window that nobody opened for so long does not come back.
  const KEPT_MS=30*24*60*60*1000,RELOAD_MS=2000;
  const shown=createWindowState(runner.open),{changed}=runner;
  const server=connectServer({onReturn:reload});
  let memory,soon=0,deferred=false;
  runner.agents=connectAgents(server.transport,PAGE_VERSION);

  // The new server does not know the chats of this page, and the page can be older than it. Files of a draft would get lost.
  function reload(){
    deferred=shown.hasAttachments();
    if(!deferred)location.reload();
  }
  /** Takes a number that no other window has. Returns whether it got it. wait: a page before this one can still have it. */
  function takeNumber(id,wait=0){
    const options=wait?{signal:AbortSignal.timeout(wait)}:{ifAvailable:true};
    return new Promise(resolve=>{
      navigator.locks.request('circus.window.'+id,options,lock=>{
        resolve(!!lock);
        // The window has its number until it closes.
        if(lock)return new Promise(()=>{});
      }).catch(()=>resolve(false));
    });
  }
  async function findNumber(){
    const own=Number(sessionStorage.getItem(WINDOW_STATE));
    // A copy of a tab has the number of the first one.
    if(own&&await takeNumber(own,RELOAD_MS))return own;
    for(let id=1;;id++){
      // The browser can still bring back the window of a stored state.
      if(id>1&&storedWindow(windowKey(id)))continue;
      if(await takeNumber(id))return id;
    }
  }
  document.head.append(Object.assign(document.createElement('link'),{rel:'icon',href:'/icon.svg'}),Object.assign(document.createElement('link'),{rel:'apple-touch-icon',href:'/icon.png'}));
  const around=Object.assign(document.createElement('meta'),{name:'theme-color'});
  document.head.append(around);
  Object.assign(runner,{
    inBrowser:true,
    // A phone continues the page in this color, behind its clock.
    paintAround(color){document.body.style.background=around.content=color},
    // Another window of Circus is another one of the browser.
    open(){window.open(location.pathname+(sessionStorage.getItem(STANDALONE)?'#window':''),'_blank','noopener')},
    changed(w){
      changed(w);
      if(deferred)reload();
    },
    // A change of the layout must outlive also a crash, so it does not wait for the next regular copy.
    remember(){soon||=setTimeout(()=>{soon=0;memory?.remember()},1000)},
    keep(){memory?.remember()},
  });
  // In a window without an address bar, a link would open in the browser of this window. The user can have another one.
  // No state: the states show the page of the app, and checks/server.cjs shows this one.
  if(sessionStorage.getItem(STANDALONE))runner.openOutside=url=>{server.send('/live/outside',{url}).catch(error=>console.warn('The link did not open:',error))};
  window.addEventListener('pagehide',()=>memory?.remember());
  // No state: the states show the page of the app, and checks/server.cjs shows this one.
  document.addEventListener('visibilitychange',()=>{if(document.hidden)memory?.remember()});
  // The focus goes from the page to a frame inside it with a blur, too.
  const seeFront=()=>setTimeout(()=>{if(runner.isFront!==document.hasFocus())runner.setFront(document.hasFocus())});
  for(const type of ['focus','blur'])window.addEventListener(type,seeFront);
  seeFront();
  // The browser asks before it closes the page.
  window.addEventListener('beforeunload',event=>{if(shown.isLoaded()&&shown.hasAttachments())event.preventDefault()});

  findNumber().then(id=>{
    sessionStorage.setItem(WINDOW_STATE,id);
    forgetWindows(other=>other!==id&&!(storedWindow(windowKey(other))?.at>Date.now()-KEPT_MS));
    memory=shown.remember(id,windowKey(id));
    const {session,...restore}=memory.restore??{};
    shown.open({id,session,restore:memory.restore&&restore});
  });
}
