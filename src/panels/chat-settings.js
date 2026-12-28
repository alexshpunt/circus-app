// Click the chat title to rename the chat or give it an icon and a color.
// Changes show in the header and the sidebar at once. Escape restores them.
module.exports=function createChatSettings({$,Pop,session}){
  const style=document.createElement('style');
  style.textContent=require('chat-settings/styles');
  document.head.append(style);
  const button=$('paneTitle'),panel=$('chatLook'),name=$('chatName'),resetName=$('resetName');
  const look=()=>window.demo.projects.look;
  const quickIcons=8;
  // The name that stands while the field is empty: the one from before, or the default one after a reset.
  let before,kept,painted;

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
  function iconChoice(group,icon){
    const label=!icon?'Agent icon':icon.startsWith('data:')?'Your image':icon;
    return choice(group,icon,label,look().draw(icon));
  }
  // An icon from the library or an upload takes the last quick slot.
  function buildIcons(){
    const {icon}=look().get();
    const quick=look().icons.slice(0,quickIcons);
    if(icon&&!quick.includes(icon))quick[quickIcons-1]=icon;
    $('chatIcons').innerHTML=['',...quick].map(icon=>iconChoice('chatIcon',icon)).join('');
  }
  // Keep the inputs in place so arrow keys can move through a group.
  function update(){
    const {icon='',color=''}=look().get();
    if(![...panel.querySelectorAll('[name=chatIcon]')].some(input=>input.value===icon))buildIcons();
    for(const input of panel.querySelectorAll('[name=chatIcon],[name=libraryIcon]'))input.checked=input.value===icon;
    for(const input of panel.querySelectorAll('[name=chatColor]'))input.checked=input.value===color;
    const custom=color.startsWith('#');
    $('customColor').classList.toggle('chosen',custom);
    if(custom)$('customColor').style.setProperty('--custom',color);
    paint();
  }
  function build(){
    const {icons,colors}=look();
    buildIcons();
    $('libraryIcons').innerHTML=icons.slice(quickIcons).map(icon=>iconChoice('libraryIcon',icon)).join('');
    $('chatColors').innerHTML=choice('chatColor','','No color','<span class="look-none"></span>')
      +Object.entries(colors).map(([color,value])=>
        choice('chatColor',color,color,`<span style="background:${value}"></span>`)).join('');
    showLibrary(false);
    showPicker(false);
  }
  function showLibrary(shown){
    $('iconLibrary').hidden=!shown;
    $('moreIcons').setAttribute('aria-expanded',shown);
    $('iconError').textContent='';
    if(shown)showPicker(false);
  }
  // The rainbow circle is one more color choice. It takes over from the current color.
  function showPicker(shown){
    $('colorPicker').hidden=!shown;
    $('customColor').setAttribute('aria-expanded',shown);
    if(!shown)return;
    showLibrary(false);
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
  // Fit the image into a small square so that the chat keeps only the icon.
  async function upload(file){
    $('iconError').textContent='';
    const opened=before,url=URL.createObjectURL(file);
    try{
      const image=new Image();
      image.src=url;
      await image.decode();
      const size=64,width=image.naturalWidth||size,height=image.naturalHeight||size;
      const scale=size/Math.max(width,height);
      const canvas=Object.assign(document.createElement('canvas'),{width:size,height:size});
      canvas.getContext('2d').drawImage(image,(size-width*scale)/2,(size-height*scale)/2,width*scale,height*scale);
      if(panel.hidden||before!==opened)return;
      look().set({...look().get(),icon:canvas.toDataURL('image/png')});
      update();
    }catch{
      $('iconError').textContent='Cannot read this image. Choose a PNG, JPEG, WebP or SVG file.';
    }finally{URL.revokeObjectURL(url);}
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
    const chosen=look().get();
    // A quick choice closes the larger one it replaces.
    if(target.name==='chatIcon')showLibrary(false);
    if(target.name==='chatIcon'||target.name==='libraryIcon')look().set({...chosen,icon:target.value||undefined});
    else if(target.name==='chatColor'){
      look().set({...chosen,color:target.value||undefined});
      showPicker(false);
    }
    else return;
    update();
  };
  const picker=require('color-picker')($('colorPicker'),setCustom);
  $('customColor').onclick=()=>showPicker($('colorPicker').hidden);
  $('moreIcons').innerHTML=require('more-icon');
  $('moreIcons').onclick=()=>showLibrary($('iconLibrary').hidden);
  $('exportChat').onclick=()=>{close();session.export()};
  $('uploadIcon').onclick=()=>$('iconFile').click();
  $('iconFile').onchange=({target})=>{
    const [file]=target.files;
    target.value='';
    if(file)upload(file);
  };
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
