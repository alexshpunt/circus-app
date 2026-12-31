// What the states of the side panel share: files of each kind, and the ways to a view and to a file.
const {chat,project,newChat,createDisk,SHOP,HOME,said,files} = require('world');
const fromBase64 = text => Uint8Array.from(atob(text),sign => sign.charCodeAt(0));

/** A picture as a PNG. */
function picture(width = 640, height = 400) {
  const canvas = document.createElement('canvas'),pen = canvas.getContext('2d');
  Object.assign(canvas,{width,height});
  pen.scale(width / 640,height / 400);
  for (const [color,...box] of [['#f3d9a4',0,0,640,400],['#7aa6c2',0,0,640,150],['#b8651b',160,140,320,200],['#fff3dc',200,180,90,70],['#5a2f0d',350,200,80,140]]) {
    pen.fillStyle = color;
    pen.fillRect(...box);
  }
  pen.fillStyle = '#5a2f0d';
  pen.font = 'bold 36px sans-serif';
  pen.fillText('Shop',270,120);
  return fromBase64(canvas.toDataURL('image/png').split(',')[1]);
}
/** A sound as a WAV: two tones with a silence between them. */
function sound(seconds = 6) {
  const rate = 8000,count = rate * seconds,bytes = new Uint8Array(44 + count * 2),view = new DataView(bytes.buffer);
  const word = (at, text) => [...text].forEach((sign, index) => view.setUint8(at + index,sign.charCodeAt(0)));
  word(0,'RIFF');
  view.setUint32(4,36 + count * 2,true);
  word(8,'WAVEfmt ');
  for (const [at,value] of [[16,16],[24,rate],[28,rate * 2],[40,count * 2]]) view.setUint32(at,value,true);
  for (const [at,value] of [[20,1],[22,1],[32,2],[34,16]]) view.setUint16(at,value,true);
  word(36,'data');
  for (let index = 0; index < count; index++) {
    const part = index / count,loud = part > .4 && part < .55 ? 0 : Math.abs(Math.sin(part * 40)) * 20_000;
    view.setInt16(44 + index * 2,Math.sin(index / rate * 2 * Math.PI * (part < .5 ? 330 : 440)) * loud,true);
  }
  return bytes;
}
// A film of two seconds and a moving picture of one, made with FFmpeg.
const film = () => fromBase64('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');
const moving = () => fromBase64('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');

/**
 * The world with this disk. more: other files. change(disk): what is wrong with it. slow: these actions of the disk never
 * end. fails: {action: text of the error}. The other fields are those of the world.
 */
const withFiles = (more = {}, {change,slow = [],fails = {},only = false,...world} = {}) => () => {
  const disk = createDisk(SHOP,only ? more : {...files,...more}),shown = {...disk,answer(request) {
    if (slow.includes(request.action)) return new Promise(() => {});
    if (fails[request.action]) throw new Error(fails[request.action]);
    if (request.action === 'changes') return {isRepository:true,files:[]};
    return disk.answer(request);
  }};
  change?.(disk);
  return {disks:{'':shown},...world};
};
/** The last answer of the chat links these files. */
const answerLinks = paths => ({talks:{retry:[said(3,true,'Show me the files.'),said(2,false,'Here they are:\n\n' + paths.map(path => `- [${path.replace(/:\d+$/,'')}](<${path}>)`).join('\n'))]}});

async function openView({press,see}, name) {
  await press(['button','Open side panel']);
  await press(['#docNew .view-row',name]);
  await see('#paneTabs [aria-selected=true]');
}
/** Opens another view in a new tab. */
async function addView({press}, name) {
  await press(['#panelHeader button','New tab']);
  await press(['#docNew .view-row',name]);
}
/** Opens a file of the answer. Its link has this text. */
const openLink = ({press}, path) => press(['#chat .turn a',path]);

/** A state of one file: it opens from a link, and then comes last(stage). sees: a place that shows the file. */
const fileState = (name, path, content, {sees = '#docFiles .review-page',line,more,about,last,...world} = {}) => ({name,about,
  world:withFiles({...content !== undefined && {[path]:content},...more},{...answerLinks([path + (line ? ':' + line : '')]),...world}),
  async open(stage) {
    await openLink(stage,path);
    await stage.see(sees);
    await last?.(stage);
  }});

module.exports = {picture,sound,film,moving,withFiles,answerLinks,openView,addView,openLink,fileState,chat,project,newChat,createDisk,said,SHOP,HOME};
