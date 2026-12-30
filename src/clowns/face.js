// The icon of a clown: the mark of its agent as the head, with a hat askew, eyes and a nose. So the shape tells the agent, and
// the colors tell the clown. Everything is large and simple, because the icon must be clear at 16 px. It is a picture in the
// look of its chat, as one that the user uploads, so a clown can also draw its own.
const {harnessMarks,PI_MARK} = require('agents/icon');
const looks = [
  {hat:'#7446d8',trim:'#ffc52e',nose:'#f4262f',color:'Violet',kind:'cone'},
  {hat:'#1670d8',trim:'#ffd84d',nose:'#f4262f',color:'Blue',kind:'bowler'},
  {hat:'#0b9a86',trim:'#ff7a45',nose:'#f4262f',color:'Teal',kind:'jester'},
  {hat:'#d92f3a',trim:'#5cc4ff',nose:'#ffb514',color:'Coral',kind:'top'},
  {hat:'#e0308a',trim:'#42dcc8',nose:'#f4262f',color:'Rose',kind:'cone'},
  {hat:'#f0a010',trim:'#7a4fe0',nose:'#f4262f',color:'Amber',kind:'jester'},
  {hat:'#58921a',trim:'#ffd84d',nose:'#f4262f',color:'Olive',kind:'bowler'},
  {hat:'#46557a',trim:'#ffc533',nose:'#f4262f',color:'Slate',kind:'top'}
];
const INK = '#1f1733';
const eye = (x,y,r = 3.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width=".9"/><circle cx="${x}" cy="${y + .3}" r="${r * .58}" fill="${INK}"/>`;
/** A mark with 24 units on each side. */
const markAt = (svg,x,y,size) => svg.replace(/<title>.*?<\/title>/,'').replace(/<svg [^>]*>/,`<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24">`);
// hat: where it stands, askew on a corner.
const heads = {
  claude:() => ({hat:[22,13],nose:[16,22.6],body:markAt(harnessMarks.claude,.5,6.2,31) + `<path d="M6.6 16.2h3.6v5.4H6.6zM21.8 16.2h3.6v5.4h-3.6z" fill="${INK}"/>`}),
  codex:() => ({hat:[21.5,11],nose:[16,22.8],
    body:`<defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#a99cff"/><stop offset="1" stop-color="#3b43f5"/></linearGradient></defs>
      <path transform="translate(16 32) scale(1.22) translate(-16 -31.2)" fill="url(#c)" d="M11 12.4a6 6 0 0 1 10 0a5.6 5.6 0 0 1 6 7.4a5.8 5.8 0 0 1-3.6 8.6a5.9 5.9 0 0 1-9 2.2a5.9 5.9 0 0 1-8.5-4.3a5.7 5.7 0 0 1-.7-8.2a5.6 5.6 0 0 1 5.8-5.7z"/>
      <path d="M5.8 15.4l4 3.4-4 3.4M22.3 20.8h4.4" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`}),
  pi:() => ({hat:[20,10.5],size:.9,nose:[19,23],eyes:eye(13,17.1,3) + eye(25.2,17.1,3),
    body:PI_MARK().replace(/<svg [^>]*>/,'<svg x="4" y="8" width="24" height="24" viewBox="165 165 470 470">')}),
  opencode:() => ({hat:[21.5,11.5],nose:[16,23],eyes:`<path fill="${INK}" d="M9.3 14.6h3.6v4.8H9.3zM19.1 14.6h3.6v4.8h-3.6z"/>`,
    body:'<path fill="#2b2727" stroke="#fff" stroke-opacity=".5" stroke-width=".7" d="M4.3 9.3h23.4v22.3H4.3z"/><path fill="#f8f5f0" d="M8 13h16v15H8z"/><path fill="#c9c5c0" d="M8 21h16v7H8z"/>'}),
  antigravity:() => ({hat:[21,10.5],nose:[16,22.6],eyes:eye(11.9,15.9,3.1) + eye(20.1,15.9,3.1),body:markAt(harnessMarks.antigravity,1,3.5,30)}),
  other:({hat}) => ({hat:[20.5,11.8],nose:[16,23.4],eyes:eye(11.3,17.3,3) + eye(20.7,17.3,3),
    body:`<g fill="${hat}"><circle cx="5" cy="16.5" r="4.6"/><circle cx="27" cy="16.5" r="4.6"/><circle cx="4.6" cy="23.5" r="4.2"/><circle cx="27.4" cy="23.5" r="4.2"/></g><circle cx="16" cy="21" r="10.8" fill="#ffe2c4"/>`})
};
const hats = {
  cone:({hat,trim}) => `<path d="M-7 1L0-8.5 7 1Q0 3.2-7 1z" fill="${hat}"/><circle cy="-8" r="3" fill="${trim}"/>`,
  bowler:({hat,trim}) => `<path d="M-6-.5V-3.5A6 6 0 0 1 6-3.5V-.5z" fill="${hat}"/><path d="M-6-3.6H6V-.5H-6z" fill="${trim}"/><rect x="-9" y="-1.2" width="18" height="3.4" rx="1.7" fill="${hat}"/>`,
  jester:({hat,trim}) => `<path d="M0 2Q-7.5 2-7-.5-6.8-4-10-5.5-5-10.5 0-5.5z" fill="${hat}"/><path d="M0 2Q7.5 2 7-.5 6.8-4 10-5.5 5-10.5 0-5.5z" fill="${trim}"/><circle cx="-9.8" cy="-4.6" r="2.4" fill="${trim}"/><circle cx="9.8" cy="-4.6" r="2.4" fill="${hat}"/>`,
  top:({hat,trim}) => `<path d="M-6-9.5H6L5 0H-5z" fill="${hat}"/><path d="M-5.3-3.8H5.3L5 0H-5z" fill="${trim}"/><rect x="-9" y="-1.2" width="18" height="3.4" rx="1.7" fill="${hat}"/>`
};
function portrait(agent, look) {
  const {hat:[x,y],nose:[u,v],size = 1,body,eyes = ''} = (Object.hasOwn(heads,agent) ? heads[agent] : heads.other)(look);
  return `<svg xmlns="http://www.w3.org/2000/svg" class="clown" viewBox="0 0 32 32">${body}${eyes}
    <g transform="translate(${look.kind === 'jester' ? x - 2 : x} ${y}) rotate(${look.kind === 'jester' ? 14 : 24}) scale(${size})" stroke="#fff" stroke-width=".8" stroke-linejoin="round" paint-order="stroke">${hats[look.kind](look)}</g>
    <circle cx="${u}" cy="${v}" r="4.7" fill="${look.nose}" stroke="#fff"/><circle cx="${u - 1.5}" cy="${v - 1.5}" r="1.2" fill="#fff" fill-opacity=".85"/></svg>`;
}
const appearanceOf = (agent, look) => ({icon:'data:image/svg+xml,' + encodeURIComponent(portrait(agent,look)),color:look.color});
/** Some looks in a random order. */
const deal = count => looks.map(look => [Math.random(),look]).sort(([a],[b]) => a - b).slice(0,count).map(([,look]) => look);
/** The icon is one that Circus drew, and no choice of the user. */
const isFace = icon => icon.startsWith('data:image/svg+xml,') && icon.includes(encodeURIComponent('class="clown"'));
module.exports = {looks,appearanceOf,deal,isFace};
