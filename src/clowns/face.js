// The icon of a clown: the mark of its agent as the head, with a hat askew, eyes and a nose. So the shape tells the agent, and
// the colors tell the clown. Everything is large and simple, because the icon must be clear at 16 px. It is a picture in the
// look of its chat, as one that the user uploads, so a clown can also draw its own.
const {harnessMarks,pairedMark} = require('agents/icon');
// The cloth is soft: a muted color with a light trim. The nose is the one strong color.
const looks = [
  {hat:'#8c74c8',trim:'#f2d38c',nose:'#f4262f',color:'Violet',kind:'cone'},
  {hat:'#5f90cc',trim:'#f3dca0',nose:'#f4262f',color:'Blue',kind:'bowler'},
  {hat:'#55a697',trim:'#f0b294',nose:'#f4262f',color:'Teal',kind:'jester'},
  {hat:'#bf5563',trim:'#b5d6ea',nose:'#ffb514',color:'Coral',kind:'top'},
  {hat:'#d67fa6',trim:'#b4ddd2',nose:'#f4262f',color:'Rose',kind:'cone'},
  {hat:'#e6b566',trim:'#a590d2',nose:'#f4262f',color:'Amber',kind:'jester'},
  {hat:'#8aa865',trim:'#f1e0a6',nose:'#f4262f',color:'Olive',kind:'bowler'},
  {hat:'#74819f',trim:'#eed29a',nose:'#f4262f',color:'Slate',kind:'top'}
];
const INK = '#1f1733';
// The eyes are drawn around their middle, so the moving figure can close them and turn them. line: the color of a closed eye.
const eye = (x,y,r = 3.2) => ({x,y,white:`<circle r="${r}" fill="#fff" stroke="${INK}" stroke-width=".9"/>`,pupil:`<circle cy=".3" r="${r * .58}" fill="${INK}"/>`});
const slot = (x,y,width,height) => ({x,y,pupil:`<path fill="${INK}" d="M${-width / 2} ${-height / 2}h${width}v${height}h${-width}z"/>`});
const sign = (x,y,path) => ({x,y,line:'#fff',pupil:`<path d="${path}" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`});
/** A mark with 24 units on each side. */
const markAt = (svg,x,y,size) => svg.replace(/<title>.*?<\/title>/,'').replace(/<svg [^>]*>/,`<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24">`);
// hat: where it stands, askew on a corner.
const heads = {
  claude:() => ({hat:[22,13],nose:[16,22.6],eyes:[slot(8.4,18.9,3.6,5.4),slot(23.6,18.9,3.6,5.4)],body:markAt(harnessMarks.color.claude,.5,6.2,31)}),
  codex:() => ({hat:[21.5,11],nose:[16,22.8],eyes:[sign(7.8,18.8,'M-2-3.4l4 3.4-4 3.4'),sign(24.5,20.8,'M-2.2 0h4.4')],
    body:`<defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#a99cff"/><stop offset="1" stop-color="#3b43f5"/></linearGradient></defs>
      <path transform="translate(16 32) scale(1.22) translate(-16 -31.2)" fill="url(#c)" d="M11 12.4a6 6 0 0 1 10 0a5.6 5.6 0 0 1 6 7.4a5.8 5.8 0 0 1-3.6 8.6a5.9 5.9 0 0 1-9 2.2a5.9 5.9 0 0 1-8.5-4.3a5.7 5.7 0 0 1-.7-8.2a5.6 5.6 0 0 1 5.8-5.7z"/>`}),
  pi:() => ({hat:[20,10.5],size:.9,nose:[19,23],eyes:[eye(13,17.1,3),eye(25.2,17.1,3)],
    body:harnessMarks.color.pi.replace(/<svg [^>]*>/,'<svg x="4" y="8" width="24" height="24" viewBox="165 165 470 470">')}),
  opencode:() => ({hat:[21.5,11.5],nose:[16,23],eyes:[slot(11.1,17,3.6,4.8),slot(20.9,17,3.6,4.8)],
    body:'<path fill="#2b2727" stroke="#fff" stroke-opacity=".5" stroke-width=".7" d="M4.3 9.3h23.4v22.3H4.3z"/><path fill="#f8f5f0" d="M8 13h16v15H8z"/><path fill="#c9c5c0" d="M8 21h16v7H8z"/>'}),
  antigravity:() => ({hat:[21,10.5],nose:[16,22.6],eyes:[eye(11.9,15.9,3.1),eye(20.1,15.9,3.1)],body:markAt(harnessMarks.color.antigravity,1,3.5,30)}),
  other:({hat}) => ({hat:[20.5,11.8],nose:[16,23.4],eyes:[eye(11.3,17.3,3),eye(20.7,17.3,3)],
    body:`<g fill="${hat}"><circle cx="5" cy="16.5" r="4.6"/><circle cx="27" cy="16.5" r="4.6"/><circle cx="4.6" cy="23.5" r="4.2"/><circle cx="27.4" cy="23.5" r="4.2"/></g><circle cx="16" cy="21" r="10.8" fill="#ffe2c4"/>`})
};
// The parts of each hat, from back to front: a path and the color that it takes.
const BRIM = ['M-8-1.2Q0 .2 8-1.2Q9.5-1.2 9.3.4Q9 1.9 7.2 2.1Q0 3.1-7.2 2.1Q-9 1.9-9.3.4Q-9.5-1.2-8-1.2z','hat'];
const ball = (x,y,r,color) => [`M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`,color];
const hats = {
  cone:[['M-6.7.3Q-2.9-3.2-1.3-7.3Q0-9.4 1.3-7.3Q2.9-3.2 6.7.3Q7.3 1.5 5.9 1.9Q0 3.2-5.9 1.9Q-7.3 1.5-6.7.3z','hat'],ball(0,-7.8,2.9,'trim')],
  bowler:[['M-6.2 0V-3.4C-6.2-11.4 6.2-11.4 6.2-3.4V0z','hat'],['M-6.2-3.9Q0-2.7 6.2-3.9V0H-6.2z','trim'],BRIM],
  jester:[['M0 2Q-7.3 2.3-6.8-.6-6.6-3.8-9.2-5.1-4.6-9.6 0-5.2z','hat'],['M0 2Q7.3 2.3 6.8-.6 6.6-3.8 9.2-5.1 4.6-9.6 0-5.2z','trim'],ball(-9,-4.4,2.2,'trim'),ball(9,-4.4,2.2,'hat')],
  top:[['M-5.1 0Q-5.1-4-5.9-7.9Q-6.1-9.3-4.7-9.5Q0-10.1 4.7-9.5Q6.1-9.3 5.9-7.9Q5.1-4 5.1 0z','hat'],['M-5.3-4.2Q0-3 5.3-4.2L5.1 0H-5.1z','trim'],BRIM]
};
/** A hat with a faint light edge around all of it. Its parts touch without a line between them. */
function hatOf(look) {
  const parts = hats[look.kind];
  return `<g class="edge" fill="#fff" stroke="#fff" stroke-width="1.1" stroke-linejoin="round" opacity=".5">${parts.map(([path]) => `<path d="${path}"/>`).join('')}</g>`
    + parts.map(([path,color]) => `<path d="${path}" fill="${look[color]}"/>`).join('');
}
const picture = body => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">' + body + '</svg>');
const headOf = (agent, look) => (Object.hasOwn(heads,agent) ? heads[agent] : heads.other)(look);
/** The layers of a face. The still icon and the moving figure are both made of them. */
function layersOf({hat:[x,y],nose,size = 1,noseSize = 1,eyes}, look) {
  const isJester = look.kind === 'jester';
  return {
    look,eyes,nose,hat:{x:isJester ? x - 2.6 : x,y,turn:isJester ? 14 : 24,size},
    noseShape:`<g transform="scale(${noseSize})"><circle r="4.7" fill="${look.nose}" stroke="#fff"/><circle cx="-1.5" cy="-1.5" r="1.2" fill="#fff" fill-opacity=".85"/></g>`,
    hatShape:hatOf(look)
  };
}
const facePartsOf = ({eyes,nose,noseShape,hat,hatShape}) => eyes.map(({x,y,white = '',pupil}) => `<g transform="translate(${x} ${y})">${white}${pupil}</g>`).join('')
  + `<g transform="translate(${hat.x} ${hat.y}) rotate(${hat.turn}) scale(${hat.size})">${hatShape}</g><g transform="translate(${nose})">${noseShape}</g>`;
function portrait(agent, look) {
  const head = headOf(agent,look);
  return `<svg xmlns="http://www.w3.org/2000/svg" class="clown" viewBox="0 0 32 32">${head.body}${facePartsOf(layersOf(head,look))}</svg>`;
}
// Where the face stands on a picture of the user. It is small, so the picture stays clear below it, also at 16 px. The eyes have a
// white of their own, so they are clear on each picture.
const ON_PICTURE = {hat:[25,3.4],size:.74,nose:[16,20.4],noseSize:.62,eyes:[eye(11.2,14.4,2.5),eye(20.8,14.4,2.5)]};
/** The agent whose mark a drawn face has. */
function agentIn(icon) {
  const drawn = decodeURIComponent(icon);
  return Object.keys(heads).find(agent => drawn.includes(heads[agent](looks[0]).body)) ?? 'other';
}
/** The face of a clown in layers. bare: its icon without eyes, nose and hat. An icon that is no face of Circus is bare as it is. */
function faceOf({icon,color}) {
  const look = looks.find(look => look.color === color) ?? looks[0];
  if (isFace(icon)) {
    const agent = agentIn(icon),head = headOf(agent,look);
    return {...layersOf(head,look),bare:picture(head.body),outline:lineHeads[agent]};
  }
  return {...layersOf(ON_PICTURE,look),bare:icon,isPicture:true};
}
// The picture is a little smaller than the icon, so the hat stands on it as on the figure.
const masked = new Map(),KEPT = 60;
/**
 * The icon of a clown with the same eyes, nose and hat as on its figure. Circus Core keeps a face as it was drawn on its first day,
 * so a face of Circus is drawn again, and a picture of the user gets its parts.
 */
function maskOf(icon, color) {
  const key = color + icon;
  if (masked.has(key)) return masked.get(key);
  if (masked.size >= KEPT) masked.clear();
  if (isFace(icon)) {
    const look = looks.find(look => look.color === color);
    masked.set(key,look ? appearanceOf(agentIn(icon),look).icon : icon);
    return masked.get(key);
  }
  const {eyes,nose,noseShape,hat,hatShape} = faceOf({icon,color});
  const drawn = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -4.6 36.6 36.6"><clipPath id="p"><rect width="32" height="32" rx="7"/></clipPath><image href="${icon.replaceAll('&','&amp;').replaceAll('"','&quot;')}" width="32" height="32" preserveAspectRatio="xMidYMid slice" clip-path="url(#p)"/>${facePartsOf({eyes,nose,noseShape,hat,hatShape})}</svg>`);
  masked.set(key,drawn);
  return drawn;
}
const appearanceOf = (agent, look) => ({icon:'data:image/svg+xml,' + encodeURIComponent(portrait(agent,look)),color:look.color});
/** Some looks in a random order. */
const deal = count => looks.map(look => [Math.random(),look]).sort(([a],[b]) => a - b).slice(0,count).map(([,look]) => look);
/** The icon is one that Circus drew, and no choice of the user. */
const isFace = icon => icon.startsWith('data:image/svg+xml,') && icon.includes(encodeURIComponent('class="clown"'));
// Each pair of like hats has a different brim or tilt in place of its color.
const lineHats = {
  Violet:'M5 5l4-4 3 4',
  Blue:'M4 5h9M6 5a3 3 0 0 1 6 0',
  Teal:'M5 5 3 2q3-1 5 1 2-2 5-1l-2 3',
  Coral:'M4 5h9M6 5l-.5-4h6L11 5',
  Rose:'M4 5l2-4 5 4',
  Amber:'M5 5 4 2l3 1 1-2 1 2 3-1-1 3',
  Olive:'M3 5h10M4 5q0-6 7 0',
  Slate:'M3 5h10M5 5 4 2l6-1 1 4'
};
const lineHeads = {
  pi:'M3 5h8v3h2v6h-3v-1H6v1H3Z',
  claude:'M3 5h10v3h2v2h-2v3H3v-3H1V8h2ZM5 13v2m6-2v2',
  codex:'M5 5h6q4 0 3 4 2 4-3 5-3 2-6 0-5-1-3-5-1-4 3-4Z',
  opencode:'M3 5h10v10H3Z',
  antigravity:'M5 5h6l4 9-4-1m-6 0-4 1Z',
  other:'M5 5h6a5.5 5.5 0 1 1-6 0Z'
};
/** A chat portrait. A chosen picture keeps its own drawing below the hat. */
function iconHtml(agent,icon,color,library) {
  const look = looks.find(one => one.color === color) ?? looks[0];
  const hat = `<path d="${lineHats[look.color]}"/>`;
  if (icon && !isFace(icon)) {
    const drawing = library ?? `<image href="${icon.replaceAll('&','&amp;').replaceAll('"','&quot;')}" width="16" height="16"/>`;
    return pairedMark(maskOf(icon,color),`${hat}<g transform="translate(2.5 5) scale(.68)">${drawing}</g>`);
  }
  const head = Object.hasOwn(lineHeads,agent) ? lineHeads[agent] : lineHeads.other;
  const eyes = agent === 'codex' ? 'M4.6 7l1.2 1-1.2 1m5.5 0h1.7' : 'M5.6 7.5v1m4.8-1v1';
  return pairedMark(icon ? maskOf(icon,color) : appearanceOf(agent,look).icon,
    `${hat}<path d="${head} ${eyes}"/><circle cx="8" cy="10.6" r="1.35"/>`);
}
module.exports = {iconHtml,looks,appearanceOf,deal,isFace,faceOf,maskOf};
