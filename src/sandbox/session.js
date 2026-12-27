// Standalone files, live preview and WebView2 keep their synchronous host.
if(window.frameElement)startSession(parent.runner);
else window.addEventListener('message',connectDesktop);

function connectDesktop(event){
  if(event.source!==parent||event.data!=='runner:connect'||!event.ports[0])return;
  window.removeEventListener('message',connectDesktop);
  const port=event.ports[0];
  const send=(...args)=>port.postMessage(args);
  let catalog,shared;
  function store(kind,key,value){
    shared[kind].set(key,value);
    send('shared',[kind,[key,value]]);
  }
  function changed(){
    const demo=window.demo;
    if(!demo)return;
    send('status',{phase:demo.phase(),pending:demo.clock.pending(),home:demo.home(),state:demo.snapshot()});
  }
  function start(config,entries,options){
    catalog=entries;
    shared=options;
    startSession({
      ...options,changed,
      saveAsset:(key,value)=>store('images',key,value),
      saveFile:(key,value)=>store('files',key,value),
      get clip(){return shared.clip},
      set clip(text){shared.clip=text;send('shared',['clip',text])},
      config:()=>config,
      list:()=>catalog.list,
      recent:()=>catalog.recent,
      objectURL:file=>URL.createObjectURL(file),
      save:(_,session)=>send('save',session),
      caption:(_,title)=>send('caption',title),
      launched:(_,choice)=>send('launched',choice),
      open:session=>send('open',session),
      openRecent:id=>send('recent',id),
      clear:()=>send('clear'),
      minimize:()=>send('minimize'),
      toggleSize(){
        send('toggle');
        return !document.getElementById('titlebar').classList.contains('restored');
      },
      beginMove:()=>send('beginMove'),
      move:(_, ...args)=>send('move',args),
      close:()=>send('close')
    });
    window.addEventListener('keydown',e=>{
      if(e.key!=='F8'&&e.key!=='F9')return;
      e.preventDefault();
      send(e.key==='F8'?'pause':'step');
    },true);
  }
  port.onmessage=({data:[action,...args]})=>{
    const demo=window.demo;
    switch(action){
      case 'start':start(...args);break;
      case 'shared':{
        const [kind,value]=args;
        if(kind==='clip')shared.clip=value;
        else shared[kind].set(...value);
        break;
      }
      case 'catalog':catalog=args[0];break;
      case 'control':demo.clock.control(...args);break;
      case 'step':demo.clock.step(...args);break;
      case 'perform':demo.perform(...args);break;
      case 'search':demo.searchSessions();break;
      case 'palette':demo.palette();break;
      case 'recents':demo.showRecents();break;
      case 'variant':demo.variant(...args);break;
      case 'focus':demo.restoreFocus();break;
      case 'simulate':demo.simulate(...args);break;
    }
  };
}
