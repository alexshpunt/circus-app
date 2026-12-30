// The words that the user selected stay selected while an answer streams. While nothing is selected, a streamed answer does
// not read the selection, because each read makes the browser compute the layout of the whole chat.
const assert = require('node:assert/strict');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {createDisk,openWithDisks,openChat} = require('./lib/disk-app.cjs');
const FOLDER = '/home/ada/shop',time = '2026-01-05T10:00:00.000Z';

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1400,height:900}}),errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror',error => errors.push(error.message));
  await openWithDisks(page,{disks:{'':createDisk(FOLDER,{})},talks:{lamp:[{from_user:true,text:'Where is it?',time},{from_user:false,text:'The lamp stands in the hall.',time}]}});
  await openChat(page,{title:'Lamp',session:'lamp',folder:FOLDER});
  const app = appOf(page),chat = app.locator('#chat');
  await chat.getByText('The lamp stands in the hall.').waitFor();
  const tell = update => page.evaluate(update => tell('lamp',update),update);
  // Each part is on the screen before the next one comes.
  async function stream(...parts) {
    for (const [text,shown] of parts) {
      await tell({sessionUpdate:'agent_message_chunk',messageId:'streamed',content:{type:'text',text}});
      await chat.getByText(shown).last().waitFor();
    }
  }
  const selected = () => chat.evaluate(() => {
    const selection = getSelection(),range = document.createRange();
    range.setStart(selection.anchorNode,selection.anchorOffset);
    range.setEnd(selection.focusNode,selection.focusOffset);
    return {text:selection.toString(),isBackward:range.collapsed && !selection.isCollapsed};
  });
  await tell({sessionUpdate:'user_message',messageId:'more',content:[{type:'text',text:'And the table?'}]});
  await tell({sessionUpdate:'state_update',state:'running'});
  await stream(['The table is','The table is']);

  // Nothing is selected.
  await chat.evaluate(() => {
    getSelection().removeAllRanges();
    window.selectionReads = [];
    for (const [name,{get,...rest}] of Object.entries(Object.getOwnPropertyDescriptors(Selection.prototype))) if (get) {
      Object.defineProperty(Selection.prototype,name,{...rest,get() {
        selectionReads.push(name);
        return get.call(this);
      }});
    }
  });
  // The first change after the selection went looks at it once.
  await stream([' in the','is in the']);
  await chat.evaluate(() => {selectionReads.length = 0});
  await stream([' big',' big'],[' room',' room'],[' of the','of the']);
  assert.deepEqual(await chat.evaluate(() => selectionReads),[],'a streamed answer reads the selection while nothing is selected');

  // Words at the end of the paragraph that grows, from both sides. The marks of Markdown replace the text under them.
  const paragraph = chat.locator('.response p').last();
  for (const [isBackward,word,parts] of [[false,'the',[[' old *hou','hou'],['se* on','house'],[' the hill','the hill']]],
    [true,'hill',[[' with **two','two'],[' doors** and','two doors'],[' a garden','a garden']]]]) {
    const ends = await paragraph.evaluate((paragraph,word) => {
      const {lastChild} = paragraph,range = document.createRange();
      range.setStart(lastChild,lastChild.data.lastIndexOf(word));
      range.setEnd(lastChild,lastChild.data.trimEnd().length);
      const {left,right,top,height} = range.getBoundingClientRect();
      return [left,right].map(x => ({x,y:top + height / 2}));
    },word);
    const frame = await (await page.locator('iframe:visible').first().elementHandle()).boundingBox();
    const [from,to] = (isBackward ? ends.reverse() : ends).map(({x,y}) => [frame.x + x,frame.y + y]);
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to,{steps:4});
    await page.mouse.up();
    assert.deepEqual(await selected(),{text:word,isBackward});
    await stream(...parts);
    assert.deepEqual(await selected(),{text:word,isBackward},'the selection changed while the answer grew');
    await page.keyboard.press('Escape');
    await chat.evaluate(() => getSelection().removeAllRanges());
  }

  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('A selection stays while an answer streams, and costs nothing while there is none.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
