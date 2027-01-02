// All tabs share one mounted conversation and one editor.
function createPanels(){
  const {createTab,nameTab:drawName,followRow}=require('tabs/look'),{isPhone}=require('phone/index');
  const template=$('projectPanes');
  document.head.append(template.content.querySelector('style'));
  $('divider').replaceWith(template.content);
  $('main').classList.add('noact');
  $('main').dataset.pane='';
  const workspace=$('main'),grip=$('divider');
  // Those outside of `views` that a new page opens again as they were.
  const OWN_TABS=new Set(['context','text','changes','tasks','memory','files']);
  const panelTabs=new Map();
  let docSerial=0;
  const currentPane=()=>workspace.dataset.pane;
  $('addPane').innerHTML=composerIcon('plus');
  let expanded=false,tiles,search,held;
  // A tab of the tree without an agent has no chat next to the panel.
  const alone=require('panels/alone');
  if(alone)document.body.classList.add('alone');
  function expand(value){
    expanded=value||!!alone;
    workspace.classList.toggle('expanded',expanded);
    tiles?.paint();
    const button=$('expandPanel');
    button.innerHTML=textIcon(expanded?'collapse':'expand');
    button.title=expanded?'Show the chat again':'Expand side panel over the chat';
    button.setAttribute('aria-label',button.title);
  }
  $('expandPanel').onclick=()=>expand(!expanded);
  expand(false);
  const paneIcon=require('action-icons')('panel');
  for(const id of ['sidebarToggle','actToggle','closePane'])$(id).innerHTML=paneIcon;
  $('actToggle').onclick=()=>{
    toggle();
    // Over a panel that takes the place of the chat, the button stays and closes it again.
    if($('actToggle').checkVisibility())$('actToggle').focus({preventScroll:true});
  };
  $('closePane').onclick=()=>closePane();
  // On a phone the list of the views comes first, because no row of tabs shows the others.
  function toggle(){if(!alone)currentPane()?closePane():openPane(!isPhone&&lastUsed()||'docNew')}

  // The commands of the panel are in the menu View and in the command palette. The panel has no menu of its own.
  function actions(){
    if(alone)return [];
    const draft=currentPane()==='draft'?action('draftBottom',()=>setDraftLayout('bottom')):
      action('draftSide',()=>setDraftLayout('side'),home||connecting||!!speechMode);
    if(currentPane()!=='history')return [draft];
    const folds=[...$('activity').querySelectorAll('details.call,details.thought')];
    const blocks=[...$('activity').querySelectorAll('.work-block,.work-part')];
    const expand=[...folds,...blocks].some(row=>!row.open);
    return [draft,action(expand?'expand':'collapse',()=>{
      folds.forEach(row=>row.open=expand);
      // Without a summary, a folded block says too little.
      for(const block of blocks)openWork(block,expand||!block.querySelector(':scope>summary>.work-summary'));
      $('activity').scrollTop=0;
    },!folds.length)];
  }

  // The views that a new tab offers. History comes last: the chat already shows the same work.
  const offers=alone?[]:[{name:'History',icon:'history',open:()=>openPane('history')}];
  const places=['Tasks','Files','Changes','History'];
  // A view of an extension names the view that it stands before. That can be one of another extension.
  function placeOf({name,before='History'},others=offers){
    if(places.includes(name))return places.indexOf(name);
    if(places.includes(before))return places.indexOf(before)-.01;
    const next=others.find(view=>view.name===before);
    return placeOf(next??{},others.filter(view=>view!==next))-.01;
  }
  function offer(view){
    if(alone?.hides(view.name))return ()=>{};
    offers.push(view);
    offers.sort((a,b)=>placeOf(a)-placeOf(b));
    newTab.paint();
    return ()=>{
      offers.splice(offers.indexOf(view),1);
      newTab.paint();
    };
  }
  const newTab=require('panels/new-tab').createNewTab({offers,pick:chooseView,composerIcon});
  $('documents').append(newTab.view);
  $('addPane').onclick=()=>addTab(tiles.first());
  const addTab=pane=>openPane('docNew',pane&&{pane});
  // The chosen view stands where the new tab was. An open one keeps its place.
  function chooseView(offer){
    const pane=tiles.paneOf('docNew'),before=new Set(tiles.order());
    offer.open();
    const key=currentPane();
    panelTabs.get(key).offer=offer.name;
    if(!before.has(key)){
      tiles.take(key);
      tiles.show(key,{pane,index:pane.tabs.indexOf('docNew')});
    }
    removeTab('docNew');
    paintPane(currentPane());
  }
  // The row of a tab without an agent has the name and the icon of its first view.
  function tellView(){
    const first=panelTabs.get(tiles?.order().find(key=>key!=='docNew'));
    if(!first)return;
    const {label,icon,offer}=first;
    alone.tell({name:label,icon,of:offer??(offers.some(({name})=>name===label)?label:alone.item.view.of||label)});
  }
  // After a restart the panel has its tabs. In another window the row opens the view that it had first.
  function startAlone(){
    if(!alone)return;
    if(!currentPane()){
      // What makes something new waits for the user.
      const first=offers.find(({name,makesNew})=>name===alone.item.view.of&&!makesNew);
      if(first)first.open();
      else openPane('docNew');
    }
    expand(true);
  }
  function focusAlone(){
    if(currentPane()==='docNew')newTab.show();
    // The view and not its tab: a focus that the program moves draws a ring around a button.
    else {
      const record=panelTabs.get(currentPane());
      record?.focus?record.focus():record?.view.focus({preventScroll:true});
    }
  }
  // These tabs open by their key alone.
  const views={
    history:['History',$('activity'),'history'],
    draft:['Draft',$('composer'),'rename'],
    docNew:['New tab',newTab.view,'panel']
  };
  const lastUsed=()=>tiles.active();
  // These views keep their state while their tab is closed.
  const kept=['history','draft','docNew','docChanges','docFiles','docUsage','docTasks'];

  function registerPane(key,label,view,icon){
    const tab=createTab(),[button,dismiss]=tab.children;
    tab.classList.add('pane-tab');
    tab.dataset.key=key;
    button.id='tab-'+key;
    button.setAttribute('aria-controls',view.id);
    button.onclick=event=>{
      openPane(key);
      // The keyboard stays in the row of tabs.
      if(event.detail)focusIn(key);
    };
    dismiss.onclick=()=>dropPane(key);
    panelTabs.set(key,{button,tab,view,icon});
    nameTab(key,label);
  }
  const focusIn=key=>panelTabs.get(key)?.focus?.();
  function nameTab(key,label){
    const record=panelTabs.get(key);
    if(!record)return;
    const {button,tab,icon}=record,dismiss=tab.querySelector('.dismiss');
    record.label=button.title=label;
    drawName(tab,label,composerIcon(icon));
    if(alone)tellView();
    window.demo?.phone?.renamed(key);
    keepControls();
    host.remember?.();
    dismiss.title=key==='draft'?'Move draft to bottom':(record.ends?.()?'End ':'Close ')+label;
    dismiss.setAttribute('aria-label',dismiss.title);
  }
  function removeTab(key){
    const record=panelTabs.get(key);
    if(!record)return;
    record.tab.remove();
    tiles.take(key);
    if(key.startsWith('doc'))record.view.hidden=true;
    // The own panel of the chat still has it.
    if(held.isBehind(key))return;
    if(!kept.includes(key))record.view.remove();
    panelTabs.delete(key);
  }
  // The user closes the tab. What ends with it cannot come back.
  function dropPane(key){
    const record=panelTabs.get(key),isEnd=!!record?.ends?.();
    takeAway(key,isEnd);
    if(!panelTabs.has(key))record?.closed?.();
  }
  function takeAway(key,isEnd){
    if(held.isHeld(key)){
      held.release();
      return (panelTabs.get(currentPane())?.button??$('actToggle')).focus({preventScroll:true});
    }
    if(!isEnd)remember(key);
    if(key==='draft'&&tiles.shown().includes('draft'))return setDraftLayout('bottom');
    if(key!==currentPane()){
      removeTab(key);
      return paintPane(currentPane()&&tiles.active());
    }
    removeTab(key);
    const next=lastUsed();
    if(!next){
      if(!alone)return closePane();
      alone.tell();
      return openPane('docNew');
    }
    openPane(next);
    panelTabs.get(next).button.focus();
    focusIn(next);
  }
  // The view goes for good, and the user did not close it. So the focus stays, and the tab cannot come back.
  function takeView(key){
    closed.forget(entry=>entry.key===key);
    if(!panelTabs.has(key))return;
    held.forget(key);
    removeTab(key);
    paintPane(currentPane()&&tiles.active()||'');
    fitDraftToColumns();
    reserveDraftSpace();
    if(alone&&!currentPane())openPane('docNew');
  }
  const closed=require('tabs/closed')();
  function remember(key){
    // A new tab has nothing to bring back, and the draft only moves.
    if(['docNew','draft'].includes(key))return;
    const {label,view,icon,source,again,comesBack}=panelTabs.get(key),pane=tiles.paneOf(key);
    closed.add({key,label,view,icon,source,again,comesBack,pane:pane.id,index:pane.tabs.indexOf(key)});
  }
  // The closed tab comes back with its view, to its old place while that pane is there.
  function reopenTab(){
    const {key,label,view,icon,source,again,comesBack,pane:id,index}=closed.take(),pane=tiles.pane(id);
    if(again){
      again();
      const opened=currentPane();
      if(!pane||tiles.paneOf(opened).tabs.length<2)return;
      tiles.take(opened);
      tiles.show(opened,{pane,index});
      return paintPane(opened);
    }
    // The same document can be open again under another key.
    const twin=/^doc\d+$/.test(key)&&[...panelTabs].find(([,entry])=>entry.label===label)?.[0];
    if(twin||panelTabs.has(key))return openPane(twin||key);
    if(!view.isConnected)$('documents').append(view);
    registerPane(key,label,view,icon);
    Object.assign(panelTabs.get(key),{source,comesBack});
    openPane(key,pane&&{pane,index});
  }
  document.head.append(Object.assign(document.createElement('style'),{textContent:require('row-menu').css}));
  const tabs=require('tabs')({area:workspace,root:document.body,selector:'.pane-tab',strip:'.pane-tabs',idOf:tab=>tab.dataset.key,
    rowOf:key=>tiles.paneOf(key),current:()=>tiles.paneOf(currentPane()),order:()=>tiles.order(),
    select(key){
      openPane(key);
      focusIn(key);
    },focus:key=>panelTabs.get(key).button.focus(),close:key=>dropPane(key),
    open:row=>addTab(row),repaint:()=>paintPane(currentPane()),
    // The chats of the window have tabs too. The last closed one of both comes back.
    canReopen:()=>window.demo.projects?.tabs?.canReopen()??!!closed.at(),
    reopen:()=>window.demo.projects?.tabs?window.demo.projects.tabs.reopen():reopenTab()});
  const holds=target=>!!target.closest('#documents,#activity,#panelHeader,.panel-tiles')||
    tiles.shown().includes('draft')&&!!target.closest('.dockwrap');
  followRow($('paneTabs'));
  function paintPane(key){textWidth.besidePanel(!key?'closed':small?'small':'open',()=>showPane(key))}
  function showPane(key){
    const shown=key?tiles.shown():[];
    workspace.classList.toggle('split',!!key);
    workspace.classList.toggle('noact',!shown.includes('history'));
    drawHistory();
    workspace.classList.toggle('documents',shown.some(id=>id.startsWith('doc')));
    workspace.dataset.pane=key;
    if(!key)expand(false);
    $('actToggle').setAttribute('aria-expanded',String(!!key));
    if(!isPhone){
      $('actToggle').title=require('shortcuts').title('panel',key?'Close side panel':'Open side panel');
      $('actToggle').setAttribute('aria-label',key?'Close side panel':'Open side panel');
    }
    $('contextChip').classList.toggle('open',key==='docUsage');
    $('contextChip').setAttribute('aria-expanded',String(key==='docUsage'));
    for(const [id,{view}] of panelTabs)if(id.startsWith('doc'))view.hidden=!shown.includes(id);
    fitPanel();
    tiles.paint(!!key);
    keepControls();
    search?.shows(key,shown);
    if(compaction)renderProgress(compaction.turn);
    if(alone)tellView();
    window.demo?.phone?.changed(key);
  }
  function openPane(key,place){
    if(isHome())return;
    if(!panelTabs.has(key)){
      registerPane(key,...views[key]);
      panelTabs.get(key).comesBack={by:key};
    }
    if(!currentPane())small=SMALL[key];
    tiles.show(key,place);
    paintPane(key);
    if(key==='docUsage')usagePanel.update();
    if(key==='draft')applyDraftLayout('side');
    else {
      if(document.body.matches('.editing')&&!tiles.shown().includes('draft'))applyDraftLayout('bottom',false);
      if(key==='docNew')newTab.show();
      else panelTabs.get(key).button.focus({preventScroll:true});
    }
    fitDraftToColumns();
    reserveDraftSpace();
    followColumns();
  }
  function closePane(){
    // The panel is all that such a page has.
    if(alone){
      if(!currentPane())openPane('docNew');
      return;
    }
    const editing=tiles.shown().includes('draft');
    if(editing)removeTab('draft');
    paintPane('');
    if(editing)applyDraftLayout('bottom');
    else $('actToggle').focus({preventScroll:true});
    fitDraftToColumns();
    reserveDraftSpace();
  }
  function releaseDraft(){
    const active=currentPane()==='draft',tiled=tiles.shown().length>1;
    held.forget('draft');
    removeTab('draft');
    // The other panes stay.
    if(active)paintPane(tiled?tiles.active():'');
    else if(currentPane())paintPane(tiles.active());
  }
  // again: opens the view anew after its tab was closed, when the view itself cannot come back.
  // comesBack: who opens it after a restart, see saved-layout.js. icon: the name of its icon. more: {ends(), closed(), focus()}, see
  // addTabs() in extensions/api.js.
  function openReview(view,source,label,icon,again,comesBack,more){
    if(!panelTabs.has(view.id))registerPane(view.id,label,view,icon);
    Object.assign(panelTabs.get(view.id),{source},again&&{again},comesBack&&{comesBack},more);
    if(more?.ends)nameTab(view.id,panelTabs.get(view.id).label);
    openPane(view.id);
  }
  function toggleUsage(){
    const {view}=usagePanel;
    if(currentPane()===view.id){
      closePane();
      return $('contextChip').focus({preventScroll:true});
    }
    if(!view.isConnected)$('documents').append(view);
    // Layouts of a chat have this name from the time when the tab was Context, so an old one opens as Usage.
    openReview(view,'','Usage','settings',undefined,{by:'context'});
  }
  function openArtifact(name,source,markdown=false){
    let key=[...panelTabs].find(([id,entry])=>!kept.includes(id)&&id.startsWith('doc')&&entry.label===name)?.[0];
    if(!key){
      key='doc'+(++docSerial);
      const view=document.createElement('article');
      view.id=key;
      view.tabIndex=0;
      view.setAttribute('aria-label',name);
      $('documents').append(view);
      registerPane(key,name,view,'file');
      panelTabs.get(key).comesBack={by:'text',state:()=>({source:panelTabs.get(key).source,markdown})};
    }
    const entry=panelTabs.get(key);
    if(entry.source!==source){
      entry.source=source;
      if(markdown)entry.view.innerHTML=draftEditor.render(source);
      else {
        const pre=document.createElement('pre');
        pre.textContent=source;
        entry.view.replaceChildren(pre);
      }
    }
    openPane(key);
  }
  // The field of the message still has its text in one line.
  const STRETCH_CHAT=420; // px
  // The views that need little room, with the width that shows all they have. The view that opens the panel decides about its
  // width. After that the width stays, whatever the user opens in the panel, so that nothing jumps.
  const SMALL={docUsage:400}; // px
  // small: the width for the view that opened the panel, when it is a small one. userSmall: what the user set for these views.
  let small,userSmall;
  // userWidth: what the user set for this chat. It stays until the user resets it. Without it the panel takes what the text
  // of the chat and the line between them leave. widened: the least width that a view needs at the moment.
  // stretched: a page of an extension gives the panel all the room that the chat can spare, or the width that the user sets then.
  let userWidth,widened,stretched;
  // The header of the panel needs this much for its buttons and a tab. It comes before the room of the chat and before each width
  // above. Panes next to each other share the header, and tiles.js gives them their room.
  let controls=0;
  const headerRoom=require('panels/header-room')({header:$('panelHeader'),row:$('paneTabs'),add:$('addPane'),tools:$('findPanel'),zoom:paneZoom,
    changed:()=>keepControls()});
  function keepControls(){
    // An expanded panel, or one in the place of the chat, has the width of the window.
    if(!tiles||!currentPane()||workspace.matches('.expanded,.compact-pane')||!$('panelHeader').checkVisibility())return;
    const needed=tiles.isBeside()?0:headerRoom();
    if(needed===controls)return;
    controls=needed;
    fitPanel();
  }
  function fitPanel(){
    const space=workspace.clientWidth;
    // A chat that is not on the screen has no width. It keeps its layout and comes back with it.
    if(!space)return;
    const compact=isPhone||space<681;
    workspace.classList.toggle('compact-pane',compact);
    if(compact)return;
    const min=Math.max(320,controls),max=Math.max(min,space-361);
    const own=stretched?stretched.width??space-STRETCH_CHAT:small?userSmall??small:userWidth??space-1-textWidth.column();
    const width=Math.round(Math.min(max,Math.max(min,own,widened??0)));
    workspace.style.setProperty('--right-size',width+'px');
    grip.setAttribute('aria-valuemin',min);
    grip.setAttribute('aria-valuemax',max);
    grip.setAttribute('aria-valuenow',width);
    grip.setAttribute('aria-valuetext',width+' pixels');
  }
  // The choice of the user, or nothing for the automatic width. Under a stretching page it lasts as long as the page.
  function setWidth(width){
    widened=undefined;
    if(stretched)stretched.width=width;
    else if(small)userSmall=width;
    else userWidth=width;
  }
  function resizePanel(width){
    setWidth(width);
    fitPanel();
  }
  // The panel is automatic again, as if the view in use had opened it now.
  function resetPanel(){
    if(stretched)return resizePanel();
    small=SMALL[currentPane()];
    setWidth();
    paintPane(currentPane());
  }
  // Another width of the text is a new choice for the panel too. The text fits the panel after it.
  function resetWidth(){
    setWidth();
    userWidth=undefined;
  }
  // A view that needs more room gets it, and gives it back unless the user changed the width meanwhile.
  function widen(least){
    if(workspace.classList.contains('compact-pane')||Number(grip.getAttribute('aria-valuenow'))>=least)return;
    widened=least;
    fitPanel();
  }
  function narrow(){
    widened=undefined;
    fitPanel();
  }
  // Later the width from before is back.
  function stretch(on){
    if(on===!!stretched)return;
    stretched=on?{}:undefined;
    fitPanel();
  }
  new ResizeObserver(fitPanel).observe(workspace);
  require('panels/column-grip')(grip,{resize:resizePanel,reset:resetPanel,zoom:paneZoom});
  const outer=()=>workspace.classList.contains('compact-pane')?workspace.clientWidth:workspace.clientWidth-361;
  tiles=require('panels/tiles')({main:workspace,header:$('panelHeader'),first:$('paneTabs'),buttons:$('findPanel'),zoom:paneZoom,
    // The window stores the new places soon.
    changed:()=>host.remember?.(),
    tabOf:key=>panelTabs.get(key).tab,viewOf:key=>key==='draft'?document.querySelector('.dockwrap'):panelTabs.get(key).view,nameOf:key=>panelTabs.get(key).label,
    composerIcon,use:(key,quiet)=>quiet?paintPane(key):openPane(key),add:addTab,room:outer,widen,narrow});
  // An older layout has the field `width`, from the time before the automatic width. The user wanted a fresh start, so nothing reads it.
  const look=()=>({open:!!currentPane(),expanded,userWidth,small,userSmall});
  function showLook({open,expanded,...widths}){
    ({userWidth,small,userSmall}=widths);
    widened=undefined;
    expand(expanded);
    paintPane(open?tiles.active():'');
    const editing=open&&tiles.shown().includes('draft');
    if(editing!==document.body.matches('.side-edit'))applyDraftLayout(editing?'side':'bottom',false);
    fitDraftToColumns();
    reserveDraftSpace();
  }
  held=require('panels/held')({tiles,tabs:panelTabs,look,show:showLook,close:removeTab,width:()=>Number(grip.getAttribute('aria-valuenow')),
    isCompact:()=>!!alone||workspace.classList.contains('compact-pane'),travel:(guest,open)=>window.demo.projects.takePanel(guest,open)});
  const saved=require('panels/saved-layout')({tiles,tabs:panelTabs,current:currentPane,close:removeTab,look,show:showLook,held});
  for(const key of Object.keys(views))saved.returns(key,()=>openPane(key));
  saved.returns('context',toggleUsage);
  saved.returns('text',({source,markdown},name)=>openArtifact(name,source,markdown));
  // Views that tell the search of the panel what they have, also while no tab shows it.
  const sources=new Set();
  /**
   * owns(key): the tabs that the search does not read by itself. read() gives the things, or a promise of them, see
   * panel-find/list.js. Returns a function that takes it back.
   */
  function addToSearch(source){
    sources.add(source);
    return ()=>sources.delete(source);
  }
  search=require('panel-find/index')({area:workspace,layer:tiles.layer,button:$('findPanel'),holds,sources,esc,current:currentPane,room:tiles.room,
    tabs:()=>[...panelTabs].filter(([key])=>!['docNew','draft'].includes(key)).map(([key,{label,icon,view}])=>({key,name:label,icon,view})),
    openTab:key=>openPane(key),searchAll:text=>window.demo.projects?.searchAll(text),
    focusTab(){
      const view=panelTabs.get(currentPane())?.view;
      if(!view)return;
      view.focus({preventScroll:true});
      if(!view.contains(document.activeElement))panelTabs.get(currentPane()).button.focus({preventScroll:true});
    }});
  function closeIfCompact(){
    // The chat can come to the screen just now.
    fitPanel();
    if(currentPane()&&workspace.classList.contains('compact-pane'))closePane();
  }
  return {
    held,tabs,holds,search,start:startAlone,focus:focusAlone,addToSearch,closed:{at:closed.at,reopen:reopenTab},
    // Whether a new page shows the same tabs. A tab of an extension can hold more than it saves, such as a web page or a terminal.
    comesBack:()=>[...panelTabs].every(([key,{comesBack}])=>key in views||OWN_TABS.has(comesBack?.by)),
    snapshot:saved.snapshot,restore:saved.restore,returns:saved.returns,
    toggle,releaseDraft,openArtifact,openReview,nameTab,closeTab:dropPane,takeView,has:key=>panelTabs.has(key),paintOffers:newTab.paint,takeOut:options=>tiles.takeOut(options),landing:open=>tiles.landing(open),offer,widen,narrow,stretch,fit:fitPanel,resetWidth,toggleUsage,currentPane,shows:key=>!!currentPane()&&tiles.shown().includes(key),
    openHistory:()=>openPane('history'),
    /** The list of the views, which is the page of a new tab. */
    openWork:()=>openPane('docNew'),
    /** What is open and has no row in that list. closing: what its cross does. */
    openTabs:()=>[...panelTabs].filter(([key,{label}])=>!['docNew','draft','history'].includes(key)&&!newTab.hasRow(label))
      .map(([key,{label:name,icon,tab}])=>({key,name,icon,closing:tab.querySelector('.dismiss').title})),
    openTab:key=>chooseView({name:panelTabs.get(key).offer,open:()=>openPane(key)}),listOfViews:()=>newTab.view,nameOf:key=>panelTabs.get(key)?.label,close:closePane,
    actions,
    openDraft:()=>openPane('draft'),
    closeIfCompact,
    // For actions that lead to the chat.
    showChat(){expand(false);closeIfCompact()},
    /** A page takes the place of the chat, and the button of the panel stands in its header. Without a header the chat is back. */
    hostPage(header){
      header?header.append($('actToggle')):$('chatOptions').after($('actToggle'));
      if(!header&&home&&!alone)paintPane('');
    }
  };
}
