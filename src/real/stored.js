// The search field over the sessions that the agents have in the folder of the chat.
function ageOf(time){
  const minutes=Math.floor((Date.now()-Date.parse(time))/60_000);
  if(minutes<1)return 'just now';
  if(minutes<60)return minutes+' min ago';
  if(minutes<24*60)return Math.floor(minutes/60)+' h ago';
  return new Date(time).toLocaleDateString('en',{day:'numeric',month:'short'});
}
async function storedSessions(agent,folder){
  const sessions=[];
  let cursor;
  do{
    const page=await host.agents.on(st.machine).request(agent,'session/list',{cwd:folder,...(cursor&&{cursor})});
    sessions.push(...page.sessions);
    cursor=page.nextCursor;
  }while(cursor);
  return sessions;
}
// The title that the agent gave the session of this chat, also when the agent sleeps.
async function storedTitle(){
  try{
    await host.agents.on(st.machine).opened;
    const sessions=await storedSessions(st.harness,st.folder);
    return sessions.find(({sessionId})=>sessionId===cfg.real.session)?.title;
  }
  // The first message names the chat until the agent answers again.
  catch{return undefined}
}
function searchStored(){
  const {harnessIcon}=require('agents/icon'),{machine,folder}=st,agents=host.agents.on(machine).agents();
  const found=[],waiting=new Set(agents.map(({name})=>name)),failed=[];
  const row=({agent,sessionId,title,updatedAt})=>({
    ...item(title||'Untitled session',()=>{
      draftEditor.focus();
      host.openStored(window,{title:title||'Untitled session',real:{session:sessionId,updatedAt},state:{machine,harness:agent,folder}});
    },updatedAt?ageOf(updatedAt):''),
    lead:harnessIcon(agent)
  });
  function rows(){
    found.sort((a,b)=>(Date.parse(b.updatedAt)||0)-(Date.parse(a.updatedAt)||0));
    return [...found.map(row),...failed.map(text=>item(text,null,'',true)),
      ...(waiting.size?[item(`Asking ${[...waiting].join(', ')}…`,null,'',true)]:[])];
  }
  const search={anchor:$('titlebar'),align:'center',width:520,items:rows(),
    filter:true,placeholder:`Search sessions in ${folder}…`,onClose:draftEditor.focus,onPick:i=>i.run()};
  Pop.open(search);
  let shown=Pop.items;
  for(const {id,name} of agents)storedSessions(id,folder)
    .then(sessions=>found.push(...sessions.map(session=>({...session,agent:id}))),error=>failed.push(name+': '+error.message))
    .finally(()=>{
      waiting.delete(name);
      // The answer comes when the user already closed the field or opened another one.
      if(!Pop.isOpen()||Pop.items!==shown)return;
      shown=Pop.items=rows();
      if(Pop.visible()[Pop.sel]?.off)Pop.sel=Pop.nextIdx(-1,1);
      Pop.render();Pop.position();
    });
}
