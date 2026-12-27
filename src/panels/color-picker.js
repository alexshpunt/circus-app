// Pick any color with a saturation and brightness field, a hue slider or a hex value.
const clamp=(value,max=1)=>Math.min(max,Math.max(0,value));

function parseHex(text){
  let digits=text.trim().replace(/^#/,'').toLowerCase();
  if(/^[0-9a-f]{3}$/.test(digits))digits=digits.replace(/./g,'$&$&');
  return /^[0-9a-f]{6}$/.test(digits)?'#'+digits:null;
}
function toHex({hue,saturation,value}){
  const channel=offset=>{
    const k=(offset+hue/60)%6;
    const level=value-value*saturation*clamp(Math.min(k,4-k));
    return Math.round(level*255).toString(16).padStart(2,'0');
  };
  return '#'+channel(5)+channel(3)+channel(1);
}
// Gray has no hue and black has no saturation. Keep the previous ones.
function fromHex(hex,previous){
  const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
  const value=Math.max(r,g,b),range=value-Math.min(r,g,b);
  if(!value)return {...previous,value};
  if(!range)return {...previous,saturation:0,value};
  const sector=value===r?(g-b)/range+6:value===g?(b-r)/range+2:(r-g)/range+4;
  return {hue:sector%6*60,saturation:range/value,value};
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
    <div class="color-row">
      <div class="color-hue" role="slider" tabindex="0" aria-label="Hue" aria-valuemin="0" aria-valuemax="360">
        <span class="color-rail"><span class="color-thumb"></span></span>
      </div>
      <input class="color-hex" type="text" aria-label="Hex color" spellcheck="false" autocomplete="off">
    </div>`;
  const [field,hue,rail,hexInput]=['.color-field','.color-hue','.color-rail','.color-hex'].map(s=>root.querySelector(s));
  let color={hue:0,saturation:1,value:1};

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
    // Leave a short or unprefixed value alone while the user types it.
    if(parseHex(hexInput.value)!==hex)hexInput.value=hex;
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
  hexInput.oninput=()=>{
    const hex=parseHex(hexInput.value);
    if(hex)change(fromHex(hex,color));
  };
  hexInput.onblur=()=>{hexInput.value=toHex(color);};

  paint();
  return {
    set(hex){
      const next=parseHex(hex);
      // The same color can come back from the caller. Keep the exact hue.
      if(!next||next===toHex(color))return;
      color=fromHex(next,color);
      paint();
    }
  };
};
