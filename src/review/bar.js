// The review bar of the prototype: its states, the clock and the simulated windows. The app has none of it.
let reviewFrame;
$('desktop').append($('other'),$('toasts'));
const reviewSample=!isolated&&location.hash==='#review';
// Beside real agents the bar and its keys are away.
const reviewing=()=>!reviewSample&&!runner.agents;
const reviewBar={
  showNews,start:startReview,
  listWindows(){
    const list=$('windows');
    list.replaceChildren();
    for(const f of windowFrames()){
      const c=frames.get(f);
      list.add(new Option(`${c.review?'Review':c.id} · ${c.title||'New session'}`,c.id,false,f===active));
    }
    if(!active)list.selectedIndex=-1;
  },
  update(){
    const demo=api(), pending=demo?.clock.pending();
    document.querySelector('footer').hidden=!reviewing();
    $('play').classList.toggle('paused',runner.paused);$('play').textContent=runner.paused?'▶ Play':'Ⅱ Pause';
    $('next').disabled=!pending;$('tick').disabled=!demo;
    $('agents').hidden=!active?.owner;
    $('phase').textContent=demo?`${demo.phase()}${runner.paused?' · paused':''}`:'No window';
  },
  key(e){if(reviewing()&&(e.key==='F8'||e.key==='F9')){e.preventDefault();e.key==='F8'?pause(!runner.paused):step()}},
  // After a reload of the app: the state that the window showed.
  restore(options){
    for(const k of fields)$(k).checked=!!options[k];
    for(const k of ['scene','prompt','draft','overlay'])$(k).value=options[k];
    loadState();
  }
};
function pause(value){runner.paused=value;for(const f of frames.keys()){
  api(f)?.clock.control(value,runner.rate);api(f)?.perform(value);
  if(f.owner===f)f.projects.pause(value);
}update()}
function step(ms){pause(true);const demo=api();if(ms)demo?.clock.step(ms);else demo?.nextEvent();update()}
// Another window in front of Circus. Only then does Windows tell that an agent needs the user or failed.
function setFront(front){
  $('other').hidden=front;
  $('otherWindow').setAttribute('aria-pressed',String(!front));
  if(front)$('toasts').replaceChildren();
  for(const f of frames.keys())if(f.owner===f)f.projects.front(front);
}
function showNews({id,name,text,open}){
  const toast=document.createElement('button');
  toast.dataset.chat=id;
  toast.innerHTML='<small>'+api().logo+'Circus</small><strong></strong><span></span>';
  toast.children[1].textContent=name;toast.children[2].textContent=text;
  toast.onclick=()=>{setFront(true);open();active?.contentWindow.focus()};
  for(const old of $('toasts').children)if(old.dataset.chat===id)old.remove();
  $('toasts').append(toast);
  while($('toasts').childElementCount>3)$('toasts').firstElementChild.remove();
}
$('otherWindow').onclick=()=>setFront(!$('other').hidden);
$('other').querySelector('button').onclick=()=>setFront(true);
$('agentChat').onpointerdown=$('agentChat').onfocus=()=>{
  const picked=$('agentChat').value,chats=active?.owner?.projects.chats()??[];
  $('agentChat').replaceChildren(new Option('Open chat',''),...chats.map(({id,name})=>new Option(name,id,false,id===picked)));
};
$('agentEvent').onchange=event=>{
  const name=event.target.value,{owner}=active,id=$('agentChat').value;
  event.target.value='';
  if(!name)return;
  const item=owner.projects.chats().find(chat=>chat.id===id);
  const frame=item?owner.openChat(item):active;
  if(api(frame))api(frame).simulateAgent(name);
  else frame.addEventListener('load',()=>api(frame).simulateAgent(name),{once:true});
};
const fields=['history','steer','queue','hideActivity'];
function compatible(){const scene=$('scene').value;for(const k of ['queue','steer'])$(k).disabled=!['sent','read','bash','stream','ask'].includes(scene);if(scene.startsWith('compact'))$('queue').disabled=false;$('history').disabled=!['sent','read','bash','stream','ask','stop','done','dictate','dictate-fail','voice'].includes(scene);$('draft').disabled=['draft','connect','starting','sending','fail'].includes(scene)}
function loadState(pauseAfter=$('scene').value!=='annotations'){
  compatible();pause(pauseAfter);
  const state=api()?.snapshot(),review={scene:$('scene').value,prompt:$('prompt').value,draft:$('draft').value,overlay:$('overlay').value};
  for(const k of fields)review[k]=!$(k).disabled&&$(k).checked;
  if(frames.has(reviewFrame))removeFrame(reviewFrame);
  runner.open({state,review});reviewFrame=active;
}
$('scene').onchange=()=>{
  if($('scene').value.startsWith('compact'))$('hideActivity').checked=false;
  loadState();
};$('replay').onclick=()=>loadState();$('apply').onclick=()=>loadState(true);
$('combine').onclick=()=>{const box=$('settings');box.hidden=!box.hidden;$('combine').setAttribute('aria-expanded',String(!box.hidden));$('combine').textContent=box.hidden?'Combine…':'Hide options'};
$('reset').onclick=()=>{for(const k of fields)$(k).checked=k==='hideActivity';for(const k of ['prompt','draft','overlay'])$(k).value='';loadState()};
$('play').onclick=()=>pause(!runner.paused);$('next').onclick=()=>step();$('tick').onclick=()=>step(100);$('rate').onchange=e=>{runner.rate=Number(e.target.value);pause(runner.paused)};
$('windows').onchange=e=>select(windowFrames()[e.target.selectedIndex]);$('add').onclick=()=>runner.open();
$('tools').onchange=e=>{const mode=e.target.value;e.target.value='';if(!mode)return;
  if(mode==='example')return runner.open(historyList.get(discussion.id));
  if(mode==='commands')return api()?.palette();
  if(mode==='compact'){runner.compact=!runner.compact;$('tools').querySelector('[value=compact]').textContent=runner.compact?'Menu bar':'Compact menu';frames.forEach((v,f)=>api(f)?.variant(runner.compact));return}
  if(!api()||(mode==='fail'&&!api().home())||(mode==='exit'&&api().home())){
    runner.open(mode==='exit'?{title:'Circus discussion',history:example}:{},mode);
  }else api().simulate(mode);
};
compatible();

// The mockup of the terminals: the state of the samples.
const termChannel=new BroadcastChannel('circus-terminal-samples'),termScene=document.querySelector('[data-scene]');
termScene.onchange=()=>termChannel.postMessage({scene:termScene.value});
// The dark Circus is not finished. Here it shows how the terminals follow it. Chats that open later get it too.
const lookSelect=document.querySelector('[data-look]');
function paintCircus(place){
  for(const node of [place.document.documentElement,...place.document.querySelectorAll('.shell')])
    if(node.dataset.theme!==lookSelect.value)node.dataset.theme=lookSelect.value;
  for(let i=0;i<place.frames.length;i++)try{paintCircus(place.frames[i])}catch{}
}
let lookTimer;
lookSelect.onchange=()=>{clearInterval(lookTimer);paintCircus(window);if(lookSelect.value==='ink')lookTimer=setInterval(()=>paintCircus(window),500)};
