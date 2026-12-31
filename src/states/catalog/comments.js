const {picture,sound,film,fileState,withFiles,answerLinks,openLink} = require('side-panel');
const PLAN = '# Plan\n\nBake bread every day.\n\nOpen the shop at six.\n\nOrder the flour first.\n';
const box = '#docFiles .review-thread',field = box + ' textarea',act = id => `${box} [data-act="${id}"]`;
/** Writes a comment into the open window of a place. */
async function comment({press,type,key,see,gone}, words) {
  await see(box);
  if (words === undefined) return;
  await press(act('comment'));
  await type(field,words);
  await key('Enter',field);
  await gone(box);
}
const onLine = async (stage, number, words) => {
  await stage.press(`#docFiles [data-row="${number - 1}"] .number`);
  await comment(stage,words);
};
const code = (name, last, about) => fileState(name,'src/pay.js',undefined,{last,about});
const text = (name, last, more) => fileState(name,'plan.md',PLAN,{sees:['#docFiles .md','Order the flour'],last,...more});
const shop = (name, last) => fileState(name,'media/shop.png',picture,{sees:'#docFiles .picture-frame img',last});
const bell = (name, last) => fileState(name,'media/bell.wav',sound,{sees:'#docFiles .sound-bar',last});
const movie = (name, last) => fileState(name,'media/film.webm',film,{sees:'#docFiles .film-bar',last});
const FRAME = '#docFiles .picture-frame',WAVE = '#docFiles .sound-frame canvas';
const tool = name => ['#docFiles .picture-bar button',name];
const draw = async (stage, name, points) => {
  await stage.press(tool(name));
  await stage.drag(FRAME,points);
  await stage.see(box);
};
const LONG = 'The shop pays the bank here. '.repeat(16).trim();
const twoComments = async stage => {
  await onLine(stage,5,'Why does it return here?');
  await onLine(stage,6,'Use the order ID');
};

module.exports = {place:'Comments and drawings',states:[
  code('Tools for a line',stage => onLine(stage,5)),
  code('Comment on a line is written',async stage => {
    await onLine(stage,5);
    await stage.press(act('comment'));
    await stage.type(field,'Why does it return here?');
  }),
  code('Comment cannot go, no connection',async stage => {
    // The page and the frame of the chat each have a navigator.
    for (const view of [window,...[...document.querySelectorAll('iframe')].map(frame => frame.contentWindow)]) Object.defineProperty(view.navigator,'onLine',{get:() => false,configurable:true});
    await onLine(stage,5);
    await stage.press(act('comment'));
    await stage.type(field,'Why does it return here?');
    await stage.key('Control+Enter',field);
    await stage.see([box,'No connection']);
  }),
  code('Very long comment is written',async stage => {
    await onLine(stage,5);
    await stage.press(act('comment'));
    await stage.type(field,LONG);
  }),
  code('Line has a reaction',async stage => {
    await onLine(stage,5);
    await stage.press(act('👍'));
  }),
  code('More reactions',async stage => {
    await onLine(stage,5);
    await stage.press(act('more'));
    await stage.see(box + ' .emoji-grid');
  }),
  code('Two lines have comments',twoComments),
  code('List of the comments',async stage => {
    await twoComments(stage);
    await stage.press('#docFiles .review-count');
    await stage.see('#docFiles .review-list .jump-note');
  }),
  code('Comment is open again',async stage => {
    await onLine(stage,5,'Why does it return here?');
    await onLine(stage,5);
    await stage.press(act('comment'));
    await stage.see(field);
  }),
  code('Comments in the message',async stage => {
    await twoComments(stage);
    await stage.press('.annotations [data-click=toggle]');
    await stage.see('.annotations .jump-note');
  }),
  code('Comments were sent',async stage => {
    await twoComments(stage);
    await stage.type('#input','Please look at these.');
    await stage.key('Enter','#input');
    await stage.see(['#chat','Why does it return here?']);
  }),
  code('Sent comment is open',async stage => {
    await onLine(stage,5,'Why does it return here?');
    await stage.key('Enter','#input');
    await stage.see(['#chat','Why does it return here?']);
    await stage.press('#docFiles .review-count');
    await stage.press('#docFiles .review-list .jump-note');
    await stage.see([box,'Sent']);
  }),
  code('Comment without words is not sent',async stage => {
    await onLine(stage,5);
    await stage.press(act('comment'));
    await stage.press(act('send'));
    await stage.see([box,'Enter a comment']);
  }),
  {name:'Text of a comment is gone',about:'The agent changed the line after the comment.',world:() => {
    const world = withFiles({},{...answerLinks(['src/pay.js']),change:disk => {window.ownDisk = disk}})();
    return world;
  },async open(stage) {
    await openLink(stage,'src/pay.js');
    await onLine(stage,5,'Why does it return here?');
    window.ownDisk.write('src/pay.js','export const pay = () => null;\n');
    await stage.see(['#docFiles .code-row','pay = () => null']);
    await stage.press('#docFiles .review-count');
    await stage.press('#docFiles .review-list .jump-note');
    await stage.see('#docFiles .gone-text');
  }},
  text('Selected words of a text',async stage => {
    await stage.select(['#docFiles .md p','Open the shop'],'the shop at six');
    await stage.see(box);
  }),
  text('Words of a text have a comment',async stage => {
    await stage.select(['#docFiles .md p','Open the shop'],'the shop at six');
    await comment(stage,'Better at seven');
  }),
  text('Element of a page is chosen',async stage => {
    await stage.press('#docFiles .inspect');
    await stage.hover(['#docFiles .md p','Open the shop']);
  }),
  text('Drawing on a text',async stage => {
    await stage.press('#docFiles .draw-view');
    await stage.see('#docFiles .picture-bar');
    await stage.press(tool('Box'));
    await stage.drag('#docFiles .review-page',[[.05,.1],[.2,.12],[.65,.17]]);
    await stage.see(box);
  }),
  text('Tools for a drawing on a text',async stage => {
    await stage.press('#docFiles .draw-view');
    await stage.see('#docFiles .picture-bar');
  }),
  fileState('Element of a web page is chosen','index.html',undefined,{sees:'#docFiles iframe',last:async stage => {
    await stage.pause(700);
    await stage.press('#docFiles .inspect');
  }}),
  shop('Point of a picture',async stage => {
    await stage.drag(FRAME,[[.5,.5]]);
    await stage.see(box);
  }),
  shop('Points of a picture have comments',async stage => {
    for (const [x,y,words] of [[.3,.3,'Another sign'],[.7,.7,'The door is too small']]) {
      await stage.drag(FRAME,[[x,y]]);
      await comment(stage,words);
    }
  }),
  shop('Drawing by hand',stage => draw(stage,'Draw by hand',[[.2,.3],[.3,.5],[.45,.4],[.6,.6],[.7,.4]])),
  shop('Arrow on a picture',stage => draw(stage,'Arrow',[[.3,.3],[.5,.4],[.7,.6]])),
  shop('Box on a picture',stage => draw(stage,'Box',[[.3,.3],[.5,.4],[.7,.6]])),
  shop('Oval on a picture',stage => draw(stage,'Oval',[[.3,.3],[.5,.4],[.7,.6]])),
  shop('Line is being drawn',async stage => {
    await stage.press(tool('Draw by hand'));
    await stage.drag(FRAME,[[.2,.3],[.4,.6],[.6,.3]],true);
  }),
  shop('Choice of the color of a line',stage => stage.press(tool('Custom color'))),
  shop('Choice of the look of a line',stage => stage.press('#docFiles .picture-bar [data-choice]:not([data-choice=ink])')),
  shop('Last line was undone',async stage => {
    await draw(stage,'Box',[[.3,.3],[.5,.4],[.7,.6]]);
    await stage.press(tool('Undo'));
  }),
  movie('Moment of a film has a comment',async stage => {
    await stage.drag(FRAME,[[.5,.5]]);
    await comment(stage,'Stop here');
    await stage.see('#docFiles .film-marks [data-moment]');
  }),
  bell('Moment of a sound',async stage => {
    await stage.drag(WAVE,[[.4,.5]]);
    await stage.see(box);
  }),
  bell('Part of a sound has a comment',async stage => {
    await stage.drag(WAVE,[[.2,.5],[.3,.5],[.5,.5]]);
    await comment(stage,'Too loud');
  }),
  fileState('Comment on a file without a view','bin/shop.pak',[1,0,2,0,3],{sees:'#docFiles .file-message',last:async stage => {
    await stage.press('#docFiles .inspect');
    await stage.press(['#docFiles .file-message h2','shop.pak']);
    await stage.see(box);
  }}),
  {name:'Comments are off',about:'The user turned the extension off. Files have no tools for comments.',world:() => ({...fileState('','plan.md',PLAN).world(),
    host:{told:{settings:{summaries:{enabled:false,prompt:null,agents:{}},extensions_off:['annotations']}}}}),async open(stage) {
    await openLink(stage,'plan.md');
    await stage.see(['#docFiles .md','Order the flour']);
  }}
]};
