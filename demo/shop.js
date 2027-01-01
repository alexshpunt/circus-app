// The only state of the tour. The simulator still handles session history and the disk.
const {chat,project,newChat,said} = require('world');
const {row} = require('sidebar');
const question = [
  'Claude Code is writing a test. Codex is checking what the bank receives.',
  '',
  '```question',
  'Which failure should we reproduce?',
  '- Double click | Two requests arrive together.',
  '- Lost receipt | The bank charges once, but the reply never arrives.',
  '```'
].join('\n');
const code = '[src/pay.js](src/pay.js:6)',bank = '[src/bank.js](src/bank.js:2)';

function reply(session,words) {
  if (/lost receipt|timeout|lost reply/i.test(words)) {
    return '**Lost receipt:** The first charge went through. On retry, ' + bank + ' sends the same order ID. The bank must return the original receipt instead of charging again.';
  }
  if (/double click|twice|simultaneous/i.test(words)) {
    return '**Double click:** Both requests pass the paid check in ' + code + ' before either finishes. They send the same order ID. The bank must accept that ID only once.';
  }
  if (/test/i.test(words) || session === 'test') return 'Send two requests for order 42 before the first one finishes. Assert that there is **one charge** and both requests get the same receipt. See ' + code + '.';
  if (/bank|review/i.test(words) || session === 'review') return 'The request in ' + bank + ' includes the order ID. Check that the bank treats it as an idempotency key and not just a description.';
  if (/pay|line|why|return/i.test(words)) return 'The early return in ' + code + ' skips a paid order. It cannot stop two requests that both read the unpaid order.';
  return 'This demo has scripted replies. Ask about the **test**, the **bank**, or a **lost receipt**.';
}
function world() {
  const helpers = [chat('test','Write the test','claude'),chat('review','Review the payment','codex')];
  const talks = {
    retry:[said(4,true,'A customer clicked Pay twice. Can we charge them twice?'),said(3,false,question)],
    test:[said(3,true,'Reproduce a double click.'),said(2,false,'I sent both requests before the bank replied. Both reached the bank.\n\n```js\nconst receipts = await Promise.all([pay(order), pay(order)]);\nassert.equal(bank.charges.length, 1);\n```\n\nThe test passes only if the bank recognizes a retry. See ' + code + '.')],
    review:[said(3,true,'What does the bank see?'),said(1,false,reply('review',''))],
    empty:[]
  };
  return {
    list:[newChat(),project('Shop',[chat('retry','Payment retries','pi',{children:helpers})],{appearance:{icon:'Planet',color:'Violet'}})],
    talks,sessions:{test:'claude',review:'codex'},
    host:{answerAgent({method,params}) {
      if (method !== 'session/prompt') return;
      const words = params.prompt.map(part => part.text).join('\n');
      // Let the host record the prompt before it receives the answer.
      queueMicrotask(() => {
        window.say(params.sessionId,reply(params.sessionId,words));
        window.tell(params.sessionId,{sessionUpdate:'state_update',state:'idle',stopReason:'end_turn'});
      });
    }}
  };
}

async function open({see,find,press,pause}) {
  const tour = window.tour;
  const click = async place => {
    const control = await see(place);
    if (tour.playing) await press(control);
  };
  // The owner link in the header turns into a menu when space is short.
  const openChat = async name => {
    if (!find(row(name)).length) {
      await click(['button','Show sidebar']);
      await pause(1000);
    }
    if (tour.playing) await click(row(name));
  };
  await see('#chat .ask');
  if (!tour.playing) return;
  tour.caption('Pi has a question. Click anywhere in Circus to take over.');
  await pause(4500);
  if (!tour.playing) return;
  tour.caption('Open the test that Claude Code wrote for Pi.');
  await openChat('Write the test');
  await pause(4200);
  if (!tour.playing) return;
  tour.caption('Return to Pi and choose a failure to reproduce.');
  await openChat('Payment retries');
  await pause(2500);
  if (!tour.playing) return;
  await click(['#chat [role=radio]','Double click']);
  await pause(1400);
  if (!tour.playing) return;
  await click(['#chat button','Send answer']);
  await pause(3800);
  if (!tour.playing) return;
  tour.caption('Follow the link to the payment code.');
  await click(['#chat .turn a','src/pay.js']);
  if (!tour.playing) return;
  await see('#docFiles .review-page');
  tour.takeOver();
}
exports.all = [{id:'shop',world,open}];
