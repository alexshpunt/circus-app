// What a window keeps for a reload and for its next start: its projects, chats, tabs, drafts and zoom. The Windows app and the
// browser use it, see windows.js and browser-window/index.js.
const WINDOW_STATE='circus.window';
/** The first window has the name without a number. */
const windowKey=id=>id===1?WINDOW_STATE:WINDOW_STATE+'.'+id;
const storedWindow=(key=WINDOW_STATE)=>JSON.parse(localStorage.getItem(key));
// isGone(number): nobody brings this window back. The first one always stays.
function forgetWindows(isGone){
  for(const key of Object.keys(localStorage))if(key.startsWith(WINDOW_STATE+'.')&&isGone(Number(key.slice(WINDOW_STATE.length+1))))localStorage.removeItem(key);
}
function createWindowState(openFrame){
  let main,loaded=false;
  const hasFiles=draft=>!!(draft?.attached?.length||draft?.refs?.length||draft?.fields?.hasFiles);
  function* chatsWithFiles(){
    for(const [frame,session] of frames){
      const chat=api(frame),draft=chat?.draft(),sending=chat?.isSendingFiles();
      // No state: this is a list for the questions before an update.
      if(hasFiles(draft)||sending)yield {name:frame.topic?.name||session.title||'New chat',draft,sending};
    }
  }
  const hasAttachments=()=>!chatsWithFiles().next().done;
  const isKept=c=>!c.synthetic&&!c.review&&c.title&&(c.history||c.real);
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
  // A reload keeps the state only inside the app. So each window also stores a copy in the profile of the app or the browser.
  function createWindowMemory(id,key){
    const REMEMBER_MS=30_000;
    function remember(){
      const state=captureForRestart();
      if(!state)return;
      // A full storage must not stop a reload or the closing of the window.
      try{localStorage.setItem(key,JSON.stringify({...state,id,at:Date.now()}))}
      // No state: only the console has it.
      catch(error){console.error('The window was not stored:',error)}
    }
    setInterval(remember,REMEMBER_MS);
    const stored=storedWindow(key);
    return {remember,restore:stored&&renumber(stored,id)};
  }
  // A chat in a project has the number of its window in its ID, and the app can give another number.
  function renumber({id:old,at,...state},id){
    const {projects}=state;
    if(!projects||old===id)return state;
    const sessions=Object.values(projects.sessions).map(({session,...chat})=>{
      const own=id+session.id.slice(String(old).length);
      return [own,{...chat,session:{...session,id:own}}];
    });
    return {...state,projects:{...projects,sessions:Object.fromEntries(sessions)}};
  }
  /**
   * Opens the window with its first chat. restore: what capture() or captureForRestart() returned. crash: the report of the
   * app about its last end.
   */
  function open({id,session,restore,simulate,crash}){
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
      if(crash)main.projects?.offerCrashReport(crash);
    },{once:true});
  }
  return {open,main:()=>main,isLoaded:()=>loaded,isKept,hasFiles,chatsWithFiles,hasAttachments,capture:captureWindow,captureForRestart,remember:createWindowMemory};
}
