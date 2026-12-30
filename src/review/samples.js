// The sessions of the prototype and the links that open them.
const START_FOLDER='~/dev/circus';
const {turns:example,shots,work,machineLabels}=/*FIXTURE*/;
Object.assign(runner,{example,work,machineLabels,shots:isolated?shots:shots.map(src=>URL.createObjectURL(new Blob([Uint8Array.from(atob(src.split(",")[1]),c=>c.charCodeAt(0))],{type:"image/png"})))});
function seed(session){
  const id=++seq;
  historyList.set(id,{id,...session});
  return historyList.get(id);
}
for(const [title,user,text] of [
  ['Keyboard shortcuts','How do I find shortcuts?','Open **Help → Keyboard Shortcuts**.'],
  ['Window layout','Can I keep two sessions open?','Yes. Choose **Main menu → New Window**.'],
  ['Send a voice message','How do I dictate a draft?','Use the microphone next to the composer.'],
  ['Inspect a tool call','Where is the command output?','Expand the tool call in the conversation.'],
  ['Export a conversation','How can I save this chat?','Choose **Main menu → Export Session…**.'],
  ['Choose a model','How do I change the model?','Press **Ctrl+L** and choose a model.'],
  ['Zoom the window','How do I make the text larger?','Press **Ctrl++**. **Ctrl+0** resets the size.']
])seed({title,history:[{t:'09:00:00',user,tools:[],responses:[{rt:'09:00:02',text}]}]});
const discussion=seed({title:'Circus discussion',history:example});
const replay=seed({title:'Session replay',replay:true});
seed({title:'Stopped mid-reply',history:[
  {t:'09:45:00',user:'How do I queue another message?',tools:[],
    responses:[{rt:'09:45:02',text:'Press **Alt+Enter** to send it after the current turn. To steer the agent'}],notice:'Stopped.'}
]});
seed({title:'Failed check',history:[
  {t:'10:02:00',user:'Check whether the bridge builds.',tools:[
    {t:'10:02:01',name:'bash',cmd:'cargo check -p bridge',args:'cargo check -p bridge',durationMs:790,
      exit:101,fail:true,result:'error: could not find Cargo.toml in this directory or any parent directory'}
  ],responses:[{rt:'10:02:03',text:'The check stopped before compilation. This folder has no **Cargo.toml**. Open the workspace root and try again.'}]}
]});
seed({title:'Short session',history:[
  {t:'10:15:00',user:'How do I show Activity?',tools:[],
    responses:[{rt:'10:15:02',text:'Press **Ctrl+J**. Press it again to hide Activity.'}]}
]});
const compactHistory=seed({title:'History + compact + history',history:[
  {t:'10:30:00',user:'What should happen to my draft when I open another session?',tools:[],
    responses:[{rt:'10:30:03',text:'Keep it in the original window. The other session has its own draft.'}],
    compactions:[{time:'10:30:08',tokensBefore:182340,firstKept:0,
      summary:'## Session windows\n\nEach session owns a window. Opening another session must leave the unsent draft in the first window.\n\n## Next\n\nCheck how to return to it.'}]},
  {t:'10:35:00',user:'How do I get back to that draft?',tools:[],
    responses:[{rt:'10:35:02',text:'Press **Ctrl+R** and pick the original session. Its window comes back with the draft intact.'}]}
]});
function startReview(){
  if(!runner.native)runner.open(location.hash==='#recent'?replay:{});
  window.addEventListener('hashchange',openReviewLink);
  openReviewLink();
}
function openReviewLink(){
  // A page in a frame has no address, so its file can name the state.
  const name=location.hash.slice(1)||document.documentElement.dataset.state||'';
  if(name.startsWith('agents-'))return openAgentScene(name.slice(7));
  if(name==='compact-history')return runner.openRecent(compactHistory.id);
  if(name==='recent'&&active){
    if(api())api().showRecents();
    else active.addEventListener('load',e=>api(e.target)?.showRecents(),{once:true});
  }
  if(name.startsWith('compact')&&[...$('scene').options].some(o=>o.value===name)){
    $('scene').value=name;$('hideActivity').checked=false;loadState();
  }else if(['work','history','annotations','stream'].includes(name)){
    $('scene').value=name==='stream'?'playback':name;loadState();
    if(name==='stream')pause(false);
  }
}
