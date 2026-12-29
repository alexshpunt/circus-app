// Pick any color with a saturation and brightness field, a hue slider or a value such as #3e72bc or rgb(62 114 188).
const {clamp,toHex,fromHex,formats,readColor}=require('color-formats');
const createRowMenu=require('row-menu');
const {chevron}=require('chevron');

// The last format of the user, for all pickers of all chats.
const KEY='circus.color-format';
let format='HEX';
function recallFormat(){
  try{
    const saved=localStorage.getItem(KEY);
    if(saved in formats)format=saved;
  }catch{}
}
function useFormat(name){
  format=name;
  try{localStorage.setItem(KEY,name)}catch{}
}

module.exports=function createColorPicker(root,onInput){
  if(!document.getElementById('colorPickerStyle')){
    const style=document.createElement('style');
    style.id='colorPickerStyle';
    style.textContent=require('color-picker/styles');
    document.head.append(style);
  }
  root.classList.add('color-picker');
  root.innerHTML=`
    <div class="color-field" role="slider" tabindex="0" aria-label="Saturation and brightness" aria-valuemin="0" aria-valuemax="100">
      <span class="color-thumb"></span>
    </div>
    <div class="color-hue" role="slider" tabindex="0" aria-label="Hue" aria-valuemin="0" aria-valuemax="360">
      <span class="color-rail"><span class="color-thumb"></span></span>
    </div>
    <div class="color-row">
      <button type="button" class="color-format" title="Format of the value" aria-haspopup="menu" aria-expanded="false"></button>
      <input class="color-value" type="text" aria-label="Color value" spellcheck="false" autocomplete="off">
    </div>`;
  const [field,hue,rail,formatButton,text]=['.color-field','.color-hue','.color-rail','.color-format','.color-value'].map(s=>root.querySelector(s));
  const menu=createRowMenu({root,name:'color-formats'});
  let color={hue:0,saturation:1,value:1};

  // On the top layer no card cuts the menu off. It is still a part of its card, so the card stays open.
  function placeMenu(element){
    element.popover='manual';
    if(!element.matches(':popover-open'))element.showPopover();
    const {left,top,bottom}=formatButton.getBoundingClientRect(),{width,height}=element.getBoundingClientRect();
    const scale=width/element.offsetWidth,fits=bottom+4+height<=element.ownerDocument.defaultView.innerHeight-6;
    Object.assign(element.style,{left:left/scale+'px',top:(fits?bottom+4:top-height-4)/scale+'px'});
  }
  formatButton.onclick=()=>{
    if(menu.isOpen())return menu.close();
    menu.open(Object.keys(formats).map(name=>({name,chosen:name===format,run(){
      useFormat(name);
      text.value=formats[format](color);
      paint();
    }})),placeMenu,formatButton);
  };

  function place(area,x,y,fill){
    const {style}=area.querySelector('.color-thumb');
    style.setProperty('--x',x*100+'%');
    style.setProperty('--y',y*100+'%');
    style.setProperty('--fill',fill);
  }
  function paint(){
    const hex=toHex(color),saturation=Math.round(color.saturation*100),brightness=Math.round(color.value*100);
    field.style.setProperty('--hue',color.hue);
    place(field,color.saturation,1-color.value,hex);
    place(rail,color.hue/360,.5,`hsl(${color.hue} 100% 50%)`);
    field.setAttribute('aria-valuenow',saturation);
    field.setAttribute('aria-valuetext',`Saturation ${saturation}%, brightness ${brightness}%`);
    hue.setAttribute('aria-valuenow',Math.round(color.hue));
    hue.setAttribute('aria-valuetext',Math.round(color.hue)+'°');
    if(formatButton.textContent!==format)formatButton.innerHTML=`<span>${format}</span>${chevron()}`;
    // Leave the value alone as the user typed it.
    if(readColor(text.value,format)?.hex!==hex)text.value=formats[format](color);
  }
  function change(next){
    color={...color,...next};
    paint();
    onInput(toHex(color));
  }
  // Fractions of the painted box stay correct at any page zoom.
  function drag(target,area,move){
    const follow=event=>{
      const box=area.getBoundingClientRect();
      move(clamp((event.clientX-box.left)/box.width),clamp((event.clientY-box.top)/box.height));
    };
    target.onpointerdown=event=>{
      if(event.button)return;
      target.setPointerCapture(event.pointerId);
      follow(event);
    };
    target.onpointermove=event=>{if(target.hasPointerCapture(event.pointerId))follow(event);};
  }
  function keys(target,move){
    const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]};
    target.onkeydown=event=>{
      const direction=directions[event.key];
      if(!direction||event.ctrlKey||event.altKey||event.metaKey)return;
      event.preventDefault();
      move(...direction.map(step=>step*(event.shiftKey?10:1)));
    };
  }

  drag(field,field,(x,y)=>change({saturation:x,value:1-y}));
  drag(hue,rail,x=>change({hue:x*360}));
  keys(field,(x,y)=>change({saturation:clamp(color.saturation+x/100),value:clamp(color.value+y/100)}));
  keys(hue,(x,y)=>change({hue:clamp(color.hue+x+y,360)}));
  text.oninput=()=>{
    const read=readColor(text.value,format);
    if(!read)return;
    // A pasted value stays as it is, and its format becomes the one in use.
    if(read.format!==format)useFormat(read.format);
    change(fromHex(read.hex,color));
  };
  text.onblur=()=>{text.value=formats[format](color)};

  recallFormat();
  paint();
  return {
    set(hex){
      const before=format;
      recallFormat();
      // The same color can come back from the caller. Keep the exact hue.
      if(hex!==toHex(color))color=fromHex(hex,color);
      else if(before===format)return;
      paint();
    }
  };
};
