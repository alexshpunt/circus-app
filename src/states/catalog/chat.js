const {said,minutesAgo,text} = require('world');
/** One second of a quiet tone as a WAV file. */
function tone() {
  const RATE = 8000,bytes = new Uint8Array(44 + RATE),view = new DataView(bytes.buffer),write = (at, words) => bytes.set(new TextEncoder().encode(words),at);
  write(0,'RIFF');
  view.setUint32(4,36 + RATE,true);
  write(8,'WAVEfmt ');
  view.setUint32(16,16,true);
  view.setUint16(20,1,true);
  view.setUint16(22,1,true);
  view.setUint32(24,RATE,true);
  view.setUint32(28,RATE,true);
  view.setUint16(32,1,true);
  view.setUint16(34,8,true);
  write(36,'data');
  view.setUint32(40,RATE,true);
  for (let at = 0; at < RATE; at++) bytes[44 + at] = 128 + 60 * Math.sin(at / RATE * 440 * 2 * Math.PI) * (1 - at / RATE);
  return bytes;
}
const CHART = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="200"><rect width="480" height="200" fill="#e8eef9"/><path d="M40 160 L160 90 L280 120 L440 40" fill="none" stroke="#4678c8" stroke-width="8"/></svg>';
/** A chat with this one answer. */
const answer = (name, words, more = {}, open) => ({name,open,world:({files,SHOP,createDisk}) => ({
  talks:{retry:[said(5,true,more.question ?? 'Show me.'),{...said(4,false,words),...(more.content && {content:more.content})}]},
  disks:{'':createDisk(SHOP,{...files,...more.files})}
})});
const long = Array.from({length:14},(_, number) => `Paragraph ${number + 1}. The oven keeps its heat for an hour, so the second batch needs less time than the first one.`).join('\n\n');

const history = {talks:{retry:[said(9,true,'Explain it'),said(8,false,long),said(7,true,'And then?'),said(6,false,long)]}};
async function scrollUp({find,until,pause}) {
  await pause(300);
  const view = find('#chat')[0];
  view.dispatchEvent(new view.ownerDocument.defaultView.WheelEvent('wheel',{deltaY:-900,bubbles:true}));
  view.scrollTop = 0;
  await until(() => view.scrollTop < 40,'the top of the chat');
}
async function commentAbove(stage) {
  await scrollUp(stage);
  await stage.select('#chat .reply','Paragraph 2');
  await stage.press('.feedback-popup [data-act=comment]');
  await stage.type('.feedback-popup textarea','How much less time?');
  await stage.press('.feedback-popup [data-act=send]');
  await stage.see('#jump');
}

module.exports = {place:'Chat',states:[
  {name:'New chat',world:{selected:'new'}},
  {name:'First start, no chats yet',world:({newChat}) => ({selected:'new',list:[newChat()],talks:{}})},
  {name:'Conversation'},
  answer('Comment on one word','The **oven** is ready.',{},async stage => {
    await stage.press('#chat .reply strong',{shiftKey:true});
    await stage.see('.feedback-popup textarea:focus');
  }),
  answer('Comment on selected text','The oven is ready.',{},async stage => {
    await stage.select('#chat .reply p','The oven is ready.',{shiftKey:true});
    await stage.see('.feedback-popup textarea:focus');
  }),
  answer('Chat text menu','The **oven** is ready.',{},async stage => {
    await stage.pressRight('#chat .reply strong');
    await stage.see('.chat-text-menu.show');
  }),
  {name:'Many older messages',about:'The chat loads older messages when the user scrolls up.',world:{part:6,talks:{retry:Array.from({length:40},(_, turn) => [
    said(400 - turn * 5,true,'Question ' + (turn + 1)),said(398 - turn * 5,false,'Answer ' + (turn + 1) + '\n\nThe order ID stays the same.')]).flat()}}},
  {name:'Scrolled up, with the way back down',world:history,open:scrollUp},
  {name:'Reading beside the latest messages',width:1440,world:history,async open(stage) {
    await commentAbove(stage);
    await stage.see('.latest-head');
    const grip = await stage.see('#readingGrip');
    await stage.drag(grip,[[.5,.5],[-40,.5]]);
    // A synthetic drag does not give the pointer back as a real mouse does.
    grip.dispatchEvent(new PointerEvent('lostpointercapture'));
    stage.write('retry','The second batch takes five minutes less.');
    await stage.see(['#chat [slot=latest]','five minutes less']);
  }},
  {name:'Return to reading after a comment',width:540,world:history,async open(stage) {
    await commentAbove(stage);
    stage.host.tell('retry',{sessionUpdate:'state_update',state:'running'});
    await stage.see(['#jump','Working…']);
    await stage.press('#jump');
    await stage.see('.reading-return');
  }},
  {name:'Continue reading with the latest messages closed',width:1440,world:history,async open(stage) {
    await commentAbove(stage);
    await stage.press('.latest-head button');
    await stage.gone('.latest-head');
  }},
  answer('Text with all kinds of Markdown',['# Heading one','## Heading two','### Heading three','Words can be **bold**, *italic*, ~~struck~~ or `code`, and a [link](https://example.com) or a file such as [src/pay.js](src/pay.js:4).',
    '> A quote stands apart.','- A point\n- Another point\n  - A point in it','1. First\n2. Second','- [x] Done\n- [ ] Open','| Item | Budget |\n| --- | ---: |\n| Design | $900 |\n| Ads | $1,000 |',
    '---','```js\nexport const total = lines => lines.reduce((sum, { price }) => sum + price, 0);\n```','<details><summary>More</summary>Hidden until a press.</details>','Press <kbd>Ctrl</kbd> + <kbd>K</kbd>. This is <mark>marked</mark>.'].join('\n\n')),
  answer('Code: long block, diff and shell',['```js\n' + Array.from({length:45},(_, line) => `const line${line} = ${line};`).join('\n') + '\n```','```diff\n-  charge(order.total);\n+  charge(order.total, order.id);\n```','```sh\nnpm test -- --watch\n```'].join('\n\n')),
  answer('Code in other languages',[
    '```csharp\n[SerializeField] private int tries = 3;\n\n// Charges an order once.\npublic Receipt Pay(Order order) {\n  if (order.Paid) return null;\n  var client = new PaymentClient(tries);\n  return client.Send($"order-{order.Id}");\n}\n```',
    '```python\n@app.route("/pay")\ndef pay(order: Order, tries=3):\n    print("total", order.total)\n    return None\n```',
    '```yaml\non: push\njobs:\n  test:\n    timeout: 10 # minutes\n```','```dockerfile\nFROM node:24\nRUN npm ci\n```','```html\n<button class="main">Pay</button>\n```','```unknown\nlet it = stay "plain"\n```'].join('\n\n')),
  answer('Files in the answer: picture, code, table, page, Markdown',['![The logo](logo.svg)','![The payment](src/pay.js:3-8)','![Prices](prices.csv)','![Shop](index.html)','![Read me](README.md)'].join('\n\n')),
  answer('Sound and film in the answer','![Bell](bell.wav)\n\n![Oven](oven.mp4)',{files:{'bell.wav':tone(),'oven.mp4':new Uint8Array(400)}}),
  answer('File that is missing or too old for a view','![Plan](plans/none.md)\n\n![Archive](old.zip)\n\n[Gone](src/gone.js:3)',{files:{'old.zip':new Uint8Array([80,75,3,4])}}),
  answer('Live page in the answer','```html live\n<title>Price calculator</title><style>body{font:16px sans-serif;padding:16px}</style><form><label>Loaves <input type="number" value="3"></label> <button>Send</button></form>\n```\n\nThe block below shows only its source.\n\n```html\n<p>Hello</p>\n```'),
  answer('Picture without a frame','Done. <img src="logo.svg" alt="The logo" width="120" frame="none">'),
  answer('Pictures and files that the agent sends as content','',{content:[...text('The chart:'),{type:'image',data:btoa(CHART),mimeType:'image/svg+xml'},
    {type:'resource',resource:{uri:'shop://notes/plan',mimeType:'text/markdown',text:'# The plan\n\n- One key for each order\n'}},
    {type:'resource_link',uri:'file:///home/ada/shop/src/pay.js',name:'pay.js',mimeType:'text/javascript'},...text('The end.')]}),
  answer('Long answer without a break',long),
  {name:'Message of the user with a picture and files',world:{talks:{retry:[{...said(5,true,'Look at these.'),content:[...text('Look at these.'),{type:'image',data:btoa(CHART),mimeType:'image/svg+xml'},
    {type:'resource_link',uri:'file:///home/ada/shop/src/pay.js',name:'pay.js',mimeType:'text/javascript'}]},said(4,false,'I see a chart.')]}}},
  {name:'Very long message of the user',world:{talks:{retry:[said(5,true,Array(40).fill('Please check each order of the last week and tell me which one was paid twice.').join('\n')),said(4,false,'None.')]}}},
  {name:'Voice message',world:({files,SHOP,createDisk}) => ({disks:{'':createDisk(SHOP,{...files,'/home/ada/recordings/a (1).wav':tone()})},talks:{retry:[{...said(5,true,''),content:[{type:'resource_link',uri:'file:///home/ada/recordings/a%20(1).wav',name:'Voice message',mimeType:'audio/wav'}]},said(4,false,'I heard you.')]}})},
  {name:'Message of another agent',about:'Agents write to each other through circus.',async open({tell,host,world,write,rest,see}) {
    host.tell('retry',{sessionUpdate:'user_message',messageId:'hc',content:world.text('<circus>t7 finished its turn. Its answer:\nThe **retry tests** pass.\n\n```sh\nnpm test\n```</circus>')});
    write('retry','Good, then I go on.');
    rest('retry');
    await see(['#chat','then I go on']);
  }},
  {name:'Agent writes',async open({work,write,see}) {
    work('retry','Explain the retry');
    write('retry','The order ID stays the same on each');
    await see(['#chat','stays the same on each']);
  }},
  {name:'Agent thinks, nothing written yet',async open({work,see}) {
    work('retry','Explain the retry');
    await see(['#chat','Explain the retry']);
  }},
  {name:'Actions of a message',about:'The mouse is over a message.',open:({hover}) => hover('#chat .bubble')},
  {name:'More actions of an answer',open:async ({find,press,until}) => press(await until(() => find('#chat [title^="More"]').at(-1),'More'))},
  {name:'Edit of a sent message',open:({press}) => press(['#chat button','Edit'])},
  {name:'Selected text, with the comment bar',open:({select}) => select('#chat .reply','Store the result of the payment')},
  {name:'Search in the chat',async open({press,type,key}) {
    await press(['button','Find in this chat']);
    await type('input:focus','order');
    await key('F3');
    await key('Shift+Enter');
  }},
  ...['Keyboard Shortcuts','About Circus'].map(name => ({name,async open({key,press,see}) {
    await key('Control+Shift+P','#input');
    await press(['.pop-row',name]);
    await see(['#toolZoomName',name]);
  }})),
  {name:'Last reply copied',async open({key,press,see,hold}) {
    const view = (await see('#input')).ownerDocument.defaultView;
    Object.defineProperty(view.navigator,'clipboard',{value:{writeText:async () => {}}});
    await key('Control+Shift+P','#input');
    await press(['.pop-row','Copy Last Reply']);
    await hold(['#toast','Copied']);
  }},
  {name:'Settings of the chat',open:({press}) => press(['button','Settings of this chat'])}
]};
