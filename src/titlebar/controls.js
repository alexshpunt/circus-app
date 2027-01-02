// Prototype only: show the UI kit under the title bar. The kit runs on the window's own editor
// runtime, so take it from this script. In the app the slot is empty.
const kitPage=[/*KIT*/][0];
function createKitView(){
  const view=document.createElement('iframe');
  view.id='kitView';
  view.title='UI kit';
  // No state: only the prototype has the kit.
  const codes=[...document.scripts].map(script=>script.src?fetch(script.src).then(answer=>answer.text()):script.textContent);
  Promise.all(codes).then(parts=>{
    // No state: only the prototype has the kit.
    const code=parts.join('\n'),start=code.indexOf('const require=');
    // No state: only the prototype has the kit.
    const runtime=code.slice(start,code.indexOf('function startSession(',start));
    view.srcdoc=kitPage.replace('/*VENDOR*/',()=>runtime);
  });
  return view;
}
// A plain window has its caption in the chat. A window with the sidebar has one caption over all chats.
// The box holds the caption and the kit, the area takes the pointer, and the page is the window of both.
// Returns showSize() and the room in pixels that the buttons of the window take at the right edge.
function windowControls({bar,area,box,page}){
  const find=id=>bar.querySelector('#'+id);
  // The browser around has the buttons of its window.
  if(host.inBrowser)for(const id of ['minimize','maximize','closeWindow'])find(id)?.remove();
  find('sidebarToggle').onclick=()=>window.demo.projects.toggle();
  // The button stays out of the interface under review: the bar below the window opens the kit, and Kit leads back.
  if(!kitPage)find('kitToggle')?.remove();
  else find('kitToggle').onclick=()=>{
    if(!box.querySelector('#kitView'))box.append(createKitView());
    const open=box.classList.toggle('kit-open');
    find('kitToggle').setAttribute('aria-pressed',open);
    find('kitToggle').title=open?'Back to the prototype':'Open the UI kit (prototype only)';
  };
  function showSize(restored){
    if(host.inBrowser)return;
    bar.classList.toggle('restored',restored);
    const label=restored?'Maximize':'Restore Down';
    find('maximize').title=label;
    find('maximize').setAttribute('aria-label',label);
  }
  function toggleSize(){
    const restored=host.toggleSize(window);
    if(restored!==undefined)showSize(restored);
  }
  if(host.native)showSize(!host.maximized);
  if(host.inBrowser)return {showSize,room:0};
  find('minimize').onclick=()=>host.minimize(window);
  find('maximize').onclick=toggleSize;
  find('closeWindow').onclick=closeWindow;
  // The headers of the sidebar, the chat and the side panel are one caption. Any empty place moves the window.
  // The sidebar header is in a shadow root, so look through the whole path of the event.
  function dragArea(e){
    const path=e.composedPath().filter(node=>node.matches);
    if(path.some(node=>node.matches('button,input,.chat-tab,[role=dialog]')))return;
    return path.find(node=>node.matches('#titlebar,.pane-head,.sidebar-head,.chat-strip'));
  }
  area.addEventListener('dblclick',e=>{if(dragArea(e))toggleSize()});
  area.addEventListener('pointerdown',e=>{
    const grip=e.button===0&&dragArea(e);
    if(!grip)return;
    grip.setPointerCapture(e.pointerId);
    if(!host.native)host.beginMove(window);
    grip.onpointermove=event=>{
      const dx=event.screenX-e.screenX,dy=event.screenY-e.screenY;
      if(host.native){
        if(Math.hypot(dx,dy)<4)return;
        grip.releasePointerCapture(e.pointerId);
        host.drag();
        return;
      }
      let restoreAt;
      if(!bar.classList.contains('restored')){
        if(Math.hypot(dx,dy)<5)return;
        // A chat can be a part of the window, so count from the edge of the page.
        const frame=page.frameElement,x=e.clientX+(frame?.getBoundingClientRect().left??0);
        const fraction=x/(frame?page.parent.innerWidth:page.innerWidth);
        toggleSize();
        restoreAt={x,fraction};
      }
      host.move(window,dx,dy,restoreAt);
    };
    grip.onlostpointercapture=()=>{grip.onpointermove=null};
  });
  return {showSize,room:90};
}
const {showSize}=windowControls({bar:$('titlebar'),area:document,box:document.body,page:window});
window.showSize=showSize;
