// The ways to write one color: the values of CSS, and the HSB of drawing programs. The picker keeps a color as hue,
// saturation and value.
const clamp=(value,max=1)=>Math.min(max,Math.max(0,value));

function toHex({hue,saturation,value}){
  const channel=offset=>{
    const k=(offset+hue/60)%6;
    const level=value-value*saturation*clamp(Math.min(k,4-k));
    return Math.round(level*255).toString(16).padStart(2,'0');
  };
  return '#'+channel(5)+channel(3)+channel(1);
}
const channelsOf=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
// Gray has no hue and black has no saturation. Keep the previous ones.
function fromHex(hex,previous){
  const [r,g,b]=channelsOf(hex).map(channel=>channel/255);
  const value=Math.max(r,g,b),range=value-Math.min(r,g,b);
  if(!value)return {...previous,value};
  if(!range)return {...previous,saturation:0,value};
  const sector=value===r?(g-b)/range+6:value===g?(b-r)/range+2:(r-g)/range+4;
  return {hue:sector%6*60,saturation:range/value,value};
}

const percent=share=>Math.round(share*100)+'%';
// The matrices are those of Oklab, https://bottosson.github.io/posts/oklab.
function oklch(hex){
  const [r,g,b]=channelsOf(hex).map(channel=>channel/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b);
  const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b);
  const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  const a=1.9779984951*l-2.428592205*m+.4505937099*s,y=.0259040371*l+.7827717662*m-.808675766*s;
  const chroma=Number(Math.hypot(a,y).toFixed(3)),hue=chroma?(Math.round(Math.atan2(y,a)*180/Math.PI)+360)%360:0;
  // One step of lightness is large here, so it has a decimal place.
  const light=Number(((.2104542553*l+.793617785*m-.0040720468*s)*100).toFixed(1));
  return `oklch(${light}% ${chroma} ${hue})`;
}
/** Each format writes a color in its own way. The keys are the names in the menu. */
const formats={
  HEX:toHex,
  RGB:color=>`rgb(${channelsOf(toHex(color)).join(' ')})`,
  HSL({hue,saturation,value}){
    const light=value*(1-saturation/2),range=Math.min(light,1-light);
    return `hsl(${Math.round(hue)} ${percent(range?(value-light)/range:0)} ${percent(light)})`;
  },
  HSB:({hue,saturation,value})=>`hsb(${Math.round(hue)} ${percent(saturation)} ${percent(value)})`,
  OKLCH:color=>oklch(toHex(color))
};

let pixel;
// The browser reads each value of CSS, so there is no parser for it here.
function readCss(text){
  if(!CSS.supports('color',text))return;
  pixel??=Object.assign(document.createElement('canvas'),{width:1,height:1}).getContext('2d',{willReadFrequently:true});
  pixel.fillStyle=text;
  pixel.fillRect(0,0,1,1);
  return '#'+[...pixel.getImageData(0,0,1,1).data].slice(0,3).map(channel=>channel.toString(16).padStart(2,'0')).join('');
}
/**
 * Reads what the user typed or pasted, in any format. format: the one in use, for bare numbers such as 62, 114, 188.
 * Returns {hex, format}, or nothing for a value that is not complete. A transparency is left out.
 */
function readColor(text,format){
  const value=text.trim().toLowerCase().replace(/;$/,'');
  const [,mark,digits]=/^(#?)([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(value)??[];
  // Three digits can also be the first number of an RGB value.
  if(digits&&(mark||format==='HEX'||digits.length>3))
    return {hex:'#'+(digits.length===3?digits.replace(/./g,'$&$&'):digits.slice(0,6)),format:'HEX'};
  if(/^[a-z]+$/.test(value)){
    const hex=!['transparent','currentcolor'].includes(value)&&readCss(value);
    return hex?{hex,format}:undefined;
  }
  const [,name,inside]=/^([a-z]+)\((.*)\)$/.exec(value)??[,format==='HEX'?'':format.toLowerCase(),value];
  const kind={rgba:'rgb',hsla:'hsl',hsv:'hsb'}[name]??name,parts=inside.split(/[\s,/]+/).filter(Boolean).slice(0,3);
  if(!kind||parts.length<3)return;
  const own=kind.toUpperCase();
  if(kind!=='hsb'){
    const hex=readCss(`${kind}(${parts.join(' ')})`);
    return hex&&{hex,format:own in formats?own:format};
  }
  const [hue,saturation,bright]=parts.map(Number.parseFloat);
  if([hue,saturation,bright].some(Number.isNaN))return;
  return {hex:toHex({hue:(hue%360+360)%360,saturation:clamp(saturation/100),value:clamp(bright/100)}),format:own};
}

module.exports={clamp,toHex,fromHex,formats,readColor};
