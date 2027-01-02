// Files, saved choices and agent input all use the same format. Never accept CSS or markup.
const {names} = require('themes/palettes');
// Auto: the accent, the code and the terminals follow the palette, and the terminals also its mode.
const defaults = {style:'Circus',mode:'Light',palette:'Paper',accent:'Auto',code:'Auto',terminals:'Auto',terminalMode:'Auto',icons:'Auto',status:'Auto',screen:'Clean'};
const styles = ['Circus','Minimal','Terminal'];
const choices = {style:styles,mode:['Light','Dark'],palette:names,code:['Auto',...names],terminals:['Auto',...names],terminalMode:['Auto','Light','Dark'],
  icons:['Auto','Relief','Flat','Line','Nerd','Unicode','Pixel'],status:['Auto','Signs','Motion'],screen:['Clean','CRT']};
const isColor = value => typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value);
const options = {...choices,mascots:styles,typography:['Classic','System','Light','Mono'],spacing:['Regular','Compact']};

function validate(value) {
  if (!value || Array.isArray(value) || typeof value !== 'object' || !Object.hasOwn(value,'style')) {
    throw new Error('Choose a base style, for example {"style":"Minimal"}.');
  }
  for (const [key,item] of Object.entries(value)) {
    if (Object.hasOwn(options,key)) {
      if (!options[key].includes(item)) throw new Error('For '+key+', use '+options[key].join(' or ')+'.');
    } else if (key === 'radius') {
      if (!Number.isInteger(item) || item < 0 || item > 16) throw new Error('Use a corner radius from 0 to 16 pixels.');
    } else if (['accent','success','error'].includes(key)) {
      if (!(key === 'accent' && item === 'Auto') && !isColor(item)) throw new Error('For '+key+', use a color such as #4378bc.');
    } else throw new Error('Unknown theme field: '+key+'.');
  }
  return {...defaults,...value};
}
function parse(text) {
  let value;
  try {value = JSON.parse(text)} catch {throw new Error('Use a JSON theme file. See Settings → Themes in the guide.')}
  return validate(value);
}
function encode(theme) {
  const file = {style:theme.style};
  for (const key of Object.keys(theme).sort()) {
    if (key !== 'style' && theme[key] !== defaults[key]) file[key] = theme[key];
  }
  return JSON.stringify(file);
}
module.exports = {defaults,choices,isColor,validate,parse,encode};
