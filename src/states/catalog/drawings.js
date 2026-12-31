const {said} = require('world'),{fileState,picture} = require('side-panel');
const PAGE = '<title>Price calculator</title><style>body{font:16px sans-serif;margin:16px}</style><p>Choose a plan</p><button id="pro">Pro</button><p style="height:120px">Prices are without tax.</p>';
const LIVE = '.reply-embed[data-embed=page]',POPUP = '.feedback-popup';
/** The answer has a live page, and the user marks a part of it. */
const marks = (name, last, more) => ({name,...more,world:{talks:{retry:[said(5,true,'Show me the prices.'),said(4,false,'```html live height=240\n' + PAGE + '\n```\n\nThe tax comes later.')]}},async open(stage) {
  await stage.see(LIVE + ' iframe');
  // The page is in a sandbox, so nobody outside sees when it is there.
  await stage.pause(700);
  await last(stage);
}});
/** The user drew a line on the picture and quotes it. */
const quoted = (name, last) => fileState(name,'media/shop.png',picture(),{sees:'#docFiles .picture-frame img',async last(stage) {
  await stage.press(['#docFiles .picture-bar button','Draw']);
  await stage.drag('#docFiles .picture-frame',[[.2,.3],[.4,.6],[.6,.3]]);
  await stage.press(POPUP + ' [data-act=quote]');
  await stage.see(['#composer','Mark 1']);
  await last?.(stage);
}});

module.exports = {place:'Marks and drawings',states:[
  marks('Pen is on over a page',async ({press,see}) => {
    await press(LIVE + ' .draw-view');
    await see('.drawing');
  }),
  quoted('Drawing is quoted in the message'),
  quoted('Quoted drawing is open',({press}) => press('#composer img'))
]};
