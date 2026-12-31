const {said} = require('world');
const PAGE = '<title>Price calculator</title><style>body{font:16px sans-serif;margin:16px}</style><p>Choose a plan</p><button id="pro">Pro</button><p style="height:120px">Prices are without tax.</p>';
const LIVE = '.reply-embed[data-embed=page]',POPUP = '.feedback-popup';
/** The answer has a live page, and the user marks a part of it. */
const marks = (name, last, more) => ({name,...more,world:{talks:{retry:[said(5,true,'Show me the prices.'),said(4,false,'```html live height=240\n' + PAGE + '\n```\n\nThe tax comes later.')]}},async open(stage) {
  await stage.see(LIVE + ' iframe');
  // The page is in a sandbox, so nobody outside sees when it is there.
  await stage.pause(700);
  await last(stage);
}});
const draw = async ({press,drag,see}) => {
  await press(LIVE + ' .draw-view');
  await see('.drawing');
  await drag(LIVE + ' .drawing',[[.1,.3],[.4,.45]]);
  await see(POPUP);
};

module.exports = {place:'Marks and drawings',states:[
  marks('Pen is on over a page',async ({press,see}) => {
    await press(LIVE + ' .draw-view');
    await see('.drawing');
  }),
  marks('Line is drawn on a page',draw),
  marks('Line is quoted in the message',async stage => {
    await draw(stage);
    await stage.press(POPUP + ' [data-act=quote]');
    await stage.see(['#composer','Mark 1']);
  }),
  marks('Line with a comment',async stage => {
    await draw(stage);
    await stage.press(POPUP + ' [data-act=comment]');
    await stage.type(POPUP + ' textarea','Make this larger');
  }),
  marks('Comment on a line waits in the draft',async stage => {
    await draw(stage);
    await stage.press(POPUP + ' [data-act=comment]');
    await stage.type(POPUP + ' textarea','Make this larger');
    await stage.key('Enter',POPUP + ' textarea');
    await stage.see('.annotations');
  })
]};
