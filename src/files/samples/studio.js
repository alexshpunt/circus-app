// The scripts of Creative Studio in the example project. The works that they make are in built-in/creative-studio/samples.js.
const script = (...lines) => lines.join('\n') + '\n';
module.exports = [
  {path:'assets/animations/parcel-drop.js',text:script("import {scene,ease} from 'studio/anim';",'',"export default scene({seconds:2},({parcel,time}) => {","  parcel.y = ease.bounce(time) * 120;",'});')},
  {path:'assets/animations/onboarding/first-order-welcome-with-confetti.js',text:script("import {scene,confetti} from 'studio/anim';",'',"export default scene({seconds:4},({stage}) => confetti(stage,80));")},
  {path:'assets/models/gift-box.js',text:script("import {model} from 'studio/3d';","import {lid} from './gift-box/lid.js';","import {ribbon} from './gift-box/ribbon.js';",'',"export default model(box => box.add(lid,ribbon));")},
  {path:'assets/models/gift-box/lid.js',text:script("export const lid = {size:[42,8,42],color:'#c8453b'};")},
  {path:'assets/models/gift-box/ribbon.js',text:script("export const ribbon = {width:7,color:'#f3c54b'};")},
  {path:'assets/pictures/storefront/scene.js',text:script("import {picture} from 'studio/2d';","import {street} from './layers.js';",'',"export default picture({width:960,height:600},[street]);")},
  {path:'assets/pictures/storefront/layers.js',text:script("export const street = {sky:'#a9d3e8',wall:'#e9b872'};")},
  {path:'assets/sounds/coin.js',text:script("import {sound} from 'studio/sound';",'',"export default sound({seconds:.5},({tone}) => tone([988,1319]));")},
  {path:'assets/sounds/order-paid.js',text:script("import {sound} from 'studio/sound';",'',"export default sound({seconds:1.2},({tone}) => tone([523,659,784]));")}
];
