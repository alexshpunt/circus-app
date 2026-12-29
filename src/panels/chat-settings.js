// Click the chat title to rename the chat or give it an icon and a color.
// Changes show in the header and the sidebar at once. Escape restores them.
const createIconPicker=require('icon-picker');
module.exports=function createChatSettings({$,Pop,session}){
  const style=document.createElement('style');
  style.textContent=require('chat-settings/styles');
  document.head.append(style);
  const button=$('paneTitle'),panel=$('chatLook'),name=$('chatName'),resetName=$('resetName');
  const look=()=>window.demo.projects.look;
  // The name that stands while the field is empty: the one from before, or the default one after a reset.
  let before,kept,painted,icons;

  function paint(){
    const {icon,color}=look().get(),mark=look().draw(icon);
    // Both headers read the tint, so the bar above the chat and the side panel stays one color.
    $('main').style.setProperty('--chat-tint',look().tint(color));
    $('main').style.setProperty('--chat-gradient-top',look().paper(color));
    $('main').style.setProperty('--chat-accent',look().accent(color));
    if(mark!==painted)$('chatMark').innerHTML=painted=mark;
  }
  function choice(group,value,label,content){
    return `<label title="${label}"><input type="radio" name="${group}" value="${value}" aria-label="${label}">${content}</label>`;
  }
  function update(){
    const {icon='',color=''}=look().get();
    icons.show(icon);
    for(const input of panel.querySelectorAll('[name=chatColor]'))input.checked=input.value===color;
    const custom=color.startsWith('#');
    $('customColor').classList.toggle('chosen',custom);
    if(custom)$('customColor').style.setProperty('--custom',color);
    paint();
  }
  function build(){
    const {quick,library,colors,draw}=look();
    icons=createIconPicker({quick,library,draw,own:'Agent icon',upload:true,toggled:open=>{if(open)showPicker(false)},
      choose(icon){look().set({...look().get(),icon:icon||undefined});update()}});
    $('chatIcons').replaceChildren(icons.element);
    $('chatColors').innerHTML=choice('chatColor','','No color','<span class="look-none"></span>')
      +Object.entries(colors).map(([color,value])=>
        choice('chatColor',color,color,`<span style="background:${value}"></span>`)).join('');
    showPicker(false);
  }
  // The rainbow circle is one more color choice. It takes over from the current color.
  function showPicker(shown){
    $('colorPicker').hidden=!shown;
    $('customColor').setAttribute('aria-expanded',shown);
    if(!shown)return;
    icons.open(false);
    const {color='Blue'}=look().get();
    // Project colors hold a light and a dark value. The picker takes the light one.
    const hex=color.startsWith('#')?color:look().colors[color].match(/#[0-9a-f]{6}/i)[0];
    picker.set(hex);
    setCustom(hex);
  }
  function setCustom(color){
    look().set({...look().get(),color});
    update();
  }
  function open(){
    Pop.close();
    before={name:session.name,look:look().get()};
    kept=before.name;
    build();
    update();
    name.value=kept.title||session.unnamed();
    resetName.disabled=!kept.named;
    panel.hidden=false;
    button.setAttribute('aria-expanded','true');
    session.shown(true);
    name.focus();
    name.select();
  }
  function close(){
    if(panel.hidden)return;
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
  panel.onchange=({target})=>{
    if(target.name!=='chatColor')return;
    look().set({...look().get(),color:target.value||undefined});
    showPicker(false);
    update();
  };
  const picker=require('color-picker')($('colorPicker'),setCustom);
  $('customColor').onclick=()=>showPicker($('colorPicker').hidden);
  $('exportChat').onclick=()=>{close();session.export()};
  panel.onkeydown=event=>{
    event.stopPropagation();
    if(event.isComposing||!['Enter','Escape'].includes(event.key))return;
    if(event.key==='Enter'&&event.target.closest('button'))return;
    event.preventDefault();
    if(event.key==='Escape')return cancel();
    close();
    session.focus();
  };
  document.addEventListener('pointerdown',event=>{
    if(!panel.contains(event.target)&&!button.contains(event.target))close();
  },true);
  document.addEventListener('focusin',event=>{
    if(!panel.contains(event.target)&&event.target!==button)close();
  });
  return {open,paint,toggle,available:()=>button.getClientRects().length>0};
};
