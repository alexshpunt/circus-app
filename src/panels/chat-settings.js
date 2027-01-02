// Click the chat title to rename the chat or give it an icon and a color.
// Changes show in the header and the sidebar at once. Cancel restores them.
const createIconPicker=require('icon-picker'),createColorChoice=require('color-choice'),createCardActions=require('card-actions');
const sheet=require('phone/sheet'),{isPhone}=require('phone/index');

module.exports=function createChatSettings({$,Pop,session}){
  const style=document.createElement('style');
  style.textContent=require('chat-settings/styles');
  document.head.append(style);
  const button=$('paneTitle'),panel=$('chatLook'),name=$('chatName'),resetName=$('resetName');
  const look=()=>window.demo.projects.look;
  // The name that stands while the field is empty: the one from before, or the default one after a reset.
  let before,kept,painted,icons,colors;

  function paint(){
    const {icon,color}=look().get(),mark=look().draw(icon);
    // Both headers read the tint, so the bar above the chat and the side panel stays one color.
    $('main').style.setProperty('--chat-tint',look().tint(color));
    $('main').style.setProperty('--chat-gradient-top',look().paper(color));
    $('main').style.setProperty('--chat-accent',look().accent(color));
    if(mark!==painted)$('chatMark').innerHTML=painted=mark;
  }
  function update(){
    const {icon,color}=look().get();
    icons.show(icon);
    colors.show(color);
    paint();
  }
  function build(){
    const {quick,library,colors:ready,draw}=look();
    // Only one of the two panels is open, so the card stays in the window.
    icons=createIconPicker({quick,library,draw,own:'Agent icon',upload:true,toggled:open=>{if(open)colors.open(false)},
      choose(icon){look().set({...look().get(),icon:icon||undefined});update()}});
    colors=createColorChoice({colors:ready,toggled:open=>{if(open)icons.open(false)},
      choose(color){look().set({...look().get(),color:color||undefined});paint()}});
    $('chatIcons').replaceChildren(icons.element);
    $('chatColors').replaceChildren(colors.element);
  }
  function open(){
    Pop.close();
    before={name:session.name,look:look().get()};
    kept=before.name;
    build();
    update();
    name.value=kept.title||session.unnamed();
    resetName.hidden=session.keepsName();
    resetName.disabled=!kept.named;
    panel.hidden=false;
    sheet.open(panel,cancel);
    button.setAttribute('aria-expanded','true');
    session.shown(true);
    // On a phone the keyboard would hide the icons.
    if(isPhone)panel.focus();
    else{
      name.focus();
      name.select();
    }
  }
  function close(){
    if(panel.hidden)return;
    sheet.close(panel);
    panel.hidden=true;
    button.setAttribute('aria-expanded','false');
    session.shown(false);
    session.save();
  }
  function cancel(){
    session.name=before.name;
    look().set(before.look);
    paint();
    close();
    session.focus();
  }
  function typeName(){
    const title=name.value.trim();
    session.name=kept;
    if(title&&title!==kept.title)session.rename(title);
    resetName.disabled=!session.name.named;
  }
  async function reset(){
    const opened=before,title=await session.defaultName();
    if(panel.hidden||before!==opened)return;
    session.reset(title);
    kept=session.name;
    name.value=title;
    name.focus();
    name.select();
    resetName.disabled=true;
  }
  const toggle=()=>panel.hidden?open():close();

  button.onclick=toggle;
  name.oninput=typeName;
  resetName.innerHTML=session.resetIcon;
  resetName.onclick=reset;
  const apply=()=>{close();session.focus()};
  $('lookActions').replaceWith(createCardActions({cancel,apply}));
  panel.onkeydown=event=>{
    event.stopPropagation();
    if(event.isComposing||!['Enter','Escape'].includes(event.key))return;
    if(event.key==='Enter'&&event.target.closest('button'))return;
    event.preventDefault();
    if(event.key==='Escape')cancel();
    else apply();
  };
  document.addEventListener('pointerdown',event=>{
    if(!panel.contains(event.target)&&!button.contains(event.target))close();
  },true);
  document.addEventListener('focusin',event=>{
    if(!panel.contains(event.target)&&event.target!==button)close();
  });
  return {open,paint,toggle,available:()=>button.getClientRects().length>0};
};
