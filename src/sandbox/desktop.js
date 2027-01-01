// Plannotator gives each srcdoc an opaque origin, including nested windows.
const isolated=window!==top&&window.origin==='null'&&!window.frameElement;
if(isolated)document.body.classList.add('embedded-review');

function catalog(){
  const entry=({id,title})=>({id,title});
  return {list:runner.list().map(entry),recent:runner.recent().map(entry)};
}
function syncCatalog(){
  const entries=catalog();
  for(const frame of frames.keys())frame.port?.postMessage(['catalog',entries]);
}

// Mirror the simulated clipboard and attachments, not cross-origin blob URLs.
function share(source,kind,value){
  if(kind==='clip')runner.clip=value;
  else if(kind==='images')runner.images.set(...value);
  else return;
  for(const frame of frames.keys()){
    if(frame!==source)frame.port?.postMessage(['shared',kind,value]);
  }
}

function connectReview(frame){
  const {port1:port,port2}=new MessageChannel();
  const child=frame.contentWindow;
  frame.port=port;
  const send=(...args)=>port.postMessage(args);
  let status={phase:'',state:frames.get(frame).state};
  frame.reviewAPI={
    home:()=>status.home,phase:()=>status.phase,snapshot:()=>status.state,
    clock:{
      pending:()=>status.pending,
      control:(paused,rate)=>send('control',paused,rate),
      step:ms=>send('step',ms)
    },
    nextEvent:()=>send('step'),
    perform:paused=>send('perform',paused),
    // The isolated preview cannot read the shortcuts of the chat.
    shortcutCommand:e=>e.ctrlKey&&!e.altKey&&!e.shiftKey&&!e.metaKey&&e.code==='KeyR'?'recent':undefined,
    searchSessions:()=>send('search'),
    palette:()=>send('palette'),
    showRecents:()=>send('recents'),
    variant:compact=>send('variant',compact),
    restoreFocus:()=>send('focus'),
    simulate:mode=>send('simulate',mode)
  };
  port.onmessage=({data:[action,value]})=>{
    if(!frames.has(frame))return;
    switch(action){
      case 'shared':share(frame,...value);break;
      case 'status':status=value;runner.changed(child);break;
      case 'save':{
        const session=frames.get(frame);
        Object.assign(session,value);
        runner.save(child,session);
        break;
      }
      case 'caption':runner.caption(child,value);break;
      case 'launched':runner.launched(child,value);break;
      case 'open':runner.open(value);break;
      case 'recent':runner.openRecent(value);break;
      case 'clear':runner.clear();break;
      case 'minimize':runner.minimize(child);break;
      case 'toggle':runner.toggleSize(child);break;
      case 'beginMove':runner.beginMove(child);break;
      case 'move':runner.move(child,...value);break;
      case 'close':runner.close(child);break;
      case 'pause':pause(!runner.paused);break;
      case 'step':step();break;
    }
  };
  // Only the fresh port goes through postMessage. An opaque target requires "*".
  child.postMessage('runner:connect','*',[port2]);
  const {compact,paused,rate,clip,images}=runner;
  send('start',frames.get(frame),catalog(),{compact,paused,rate,clip,images,example,work,machineLabels,shots});
}
