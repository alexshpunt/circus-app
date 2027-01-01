// Works for the prototype, which has no studio. Their scripts are in files/samples/scripts.js.
const works = [
  ['anim','parcel-drop','assets/animations/parcel-drop.js'],
  ['anim','onboarding/first-order-welcome-with-confetti','assets/animations/onboarding/first-order-welcome-with-confetti.js'],
  ['3d','gift-box','assets/models/gift-box.js','assets/models/gift-box/lid.js','assets/models/gift-box/ribbon.js'],
  ['2d','storefront','assets/pictures/storefront/scene.js','assets/pictures/storefront/layers.js'],
  ['sound','coin','assets/sounds/coin.js'],
  ['sound','order-paid','assets/sounds/order-paid.js']
];
const FOLDER = '/work/sample';
/** The answer of server/assets.mjs. The prototype shows one example project in all chats. */
const answer = {home:'/home/sample',isComplete:true,places:{[FOLDER]:FOLDER},files:works.map(([tool,name,...files]) =>
  ({tool,name,path:FOLDER + '/' + files[0],files:files.map(file => FOLDER + '/' + file),folder:FOLDER,folders:[],changed:0}))};

const parcel = '<rect x="-34" y="-34" width="68" height="68" rx="5" fill="#c99257"/><path d="M-34-12h68M0-34v68" stroke="#e9c795" stroke-width="10"/>';
const pieces = Array.from({length:36},(_, at) => {
  const x = 40 + at * 53 % 560,color = ['#e2564a','#f3b63f','#3f8fd2','#3fa37a'][at % 4];
  return `<rect x="${x}" y="-20" width="9" height="15" rx="2" fill="${color}"><animateTransform attributeName="transform" type="translate" from="0 0" to="${at % 5 * 9 - 18} 430" dur="${2 + at % 7 * .3}s" begin="-${at * .37}s" repeatCount="indefinite"/></rect>`;
}).join('');
const drawings = {
  'parcel-drop':`<rect width="640" height="400" fill="#dfeaf2"/><path d="M0 330h640v70H0z" fill="#9db7a5"/><g transform="translate(320 60)"><g>${parcel}
    <animateTransform attributeName="transform" type="translate" values="0 -100;0 236;0 180;0 236;0 236" keyTimes="0;.35;.5;.65;1" calcMode="spline" keySplines=".5 0 .9 .5;.1 .5 .5 1;.5 0 .9 .5;0 0 1 1" dur="2s" repeatCount="indefinite"/></g></g>`,
  'onboarding/first-order-welcome-with-confetti':`<rect width="640" height="400" fill="#fbf1df"/><g transform="translate(320 230) scale(1.6)">${parcel}</g>${pieces}`,
  'gift-box':`<rect width="640" height="400" fill="#e8e6ee"/><ellipse cx="320" cy="316" rx="150" ry="26" fill="#cdc9d8"/><path d="M200 170l120 44v112l-120-44z" fill="#c8453b"/><path d="M440 170l-120 44v112l120-44z" fill="#a5352d"/>
    <path d="M200 170l120-44 120 44-120 44z" fill="#e0665b"/><path d="M247 187l22 8v112l-22-8zM393 187l-22 8v112l22-8z" fill="#f3c54b"/><path d="M247 187l120-44 24 9-120 44zM393 187l-120-44-24 9 120 44z" fill="#ffdb74"/>`,
  storefront:`<rect width="640" height="400" fill="#a9d3e8"/><path d="M0 330h640v70H0z" fill="#8a8f98"/><rect x="130" y="110" width="380" height="220" fill="#e9b872"/><rect x="160" y="190" width="190" height="110" fill="#fff4d6"/>
    <rect x="390" y="190" width="84" height="140" fill="#7a4a34"/><path d="M120 110h400l20 50H100z" fill="#c8453b"/><path d="M180 110l-7 50h55l3-50zM282 110l-2 50h54v-50zM384 110l6 50h55l-10-50z" fill="#fff"/>`
};
const notes = {coin:[988,1319],'order-paid':[523,659,784]};
function play(tones) {
  const sound = new AudioContext(),end = sound.currentTime + tones.length * .16 + .4;
  tones.forEach((tone, at) => {
    const voice = sound.createOscillator(),level = sound.createGain(),start = sound.currentTime + at * .16;
    voice.frequency.value = tone;
    level.gain.setValueAtTime(.12,start);
    level.gain.exponentialRampToValueAtTime(.001,start + .4);
    voice.connect(level).connect(sound.destination);
    voice.start(start);
    voice.stop(end);
  });
  setTimeout(() => sound.close(),2000);
}
/** Draws the work in place of its viewer. */
function draw(box, {tool,name}, kit) {
  const stage = document.createElement('div');
  stage.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;overflow:hidden;background:var(--paper-fill,var(--bg))';
  if (tool === 'sound') {
    const button = Object.assign(document.createElement('button'),{type:'button',className:'minibtn',textContent:'Play ' + name,onclick:() => play(notes[name])});
    stage.append(button);
  } else stage.innerHTML = `<svg viewBox="0 0 640 400" style="width:100%;height:100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${name}">${drawings[name]}</svg>`;
  box.replaceChildren(stage);
}
module.exports = {folder:FOLDER,answer,draw};
