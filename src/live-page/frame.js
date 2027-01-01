// Runs the text of an HTML page in a frame. Its scripts work, but the frame has an origin of its own, so they reach
// neither Circus nor its storage. The Windows app refuses all requests to the web from there.
const source = require('live-page/source');
const shortcuts = require('shortcuts');
// Only search and tab keys can cross the boundary of an HTML document.
const shared = shortcuts.commands.filter(({group,id}) => group === 'Tabs' || id === 'find' || id === 'findAll');
const sharedKeys = () => shared.flatMap(({id}) => shortcuts.keys(id));
// A script of the page can read all that stands in it. A WebSocket does not come to the Windows app, so the page itself has
// to refuse the web. No rule covers calls to other computers, so connect() takes them away.
const RULES = `default-src data: blob: 'unsafe-inline' 'unsafe-eval'; form-action 'none'`;
const HELLO_MS = 300;
const RESTARTS = 3;

// Runs in the frame, before the page has its first element. The scripts of the page can send messages too, but they do not
// know the secret. They can also replace `parent` and play events.
function connect(startInside,keyReader,keys,secret) {
  const {chord} = keyReader();
  const app = parent;
  for (const name of ['RTCPeerConnection','webkitRTCPeerConnection']) delete window[name];
  const send = message => app.postMessage({circus:message,secret},'*');
  const {take,begin} = startInside({send});
  addEventListener('message',event => {
    if (event.source !== app || !event.data?.circus) return;
    if (event.data.circus.keys) keys = event.data.circus.keys;
    else take(event.data.circus);
  });
  addEventListener('keydown',event => {
    if (!event.isTrusted || event.defaultPrevented || !keys.includes(chord(event))) return;
    event.preventDefault();
    const {key,code,shiftKey,ctrlKey,altKey,repeat} = event;
    send({shortcut:{key,code,shiftKey,ctrlKey,altKey,repeat}});
  });
  // The app shows where the link under the pointer or with the focus leads, and opens no other one.
  let pointed,focused,told = '';
  function tellLink(event) {
    const link = pointed ?? focused,href = link?.isConnected ? link.getAttribute('href') : null;
    const lines = href ? [...link.getClientRects()] : [];
    const {left = 0,top = 0,width = 0,height = 0} = lines.find(({top,bottom}) => event?.clientY >= top && event.clientY <= bottom) ?? lines[0] ?? {};
    if (told === (told = JSON.stringify([href,top]))) return;
    send({over:href ? {href,box:{left,top,width,height}} : null});
  }
  for (const name of ['pointerover','pointermove']) addEventListener(name,event => {
    pointed = event.target.closest?.('a[href]') ?? undefined;
    tellLink(event);
  },{capture:true,passive:true});
  addEventListener('pointerout',event => {
    if (event.relatedTarget) return;
    pointed = undefined;
    tellLink();
  });
  addEventListener('focusin',event => {
    focused = event.target.matches?.('a[href]:focus-visible') ? event.target : undefined;
    tellLink();
  });
  addEventListener('focusout',() => {
    focused = undefined;
    tellLink();
  });
  // This comes before each script of the page.
  for (const name of ['pointerdown','keydown']) addEventListener(name,event => event.isTrusted && send({press:true}),{capture:true,passive:true});
  addEventListener('wheel',() => send({turn:true}),{capture:true,passive:true});
  // The page has no address of its own, so the app follows its links.
  addEventListener('click',event => {
    const href = event.target.closest?.('a[href]')?.getAttribute('href');
    if (event.defaultPrevented || !href || /^(javascript|data|blob):/i.test(href)) return;
    event.preventDefault();
    if (!href.startsWith('#')) return void (event.isTrusted && sendLink(href,event));
    const name = decodeURIComponent(href.slice(1)),target = document.getElementById(name) ?? document.getElementsByName(name)[0];
    if (target) target.scrollIntoView();
    else if (!name || name === 'top') scrollTo(0,0);
  });
  function sendLink(href,event) {
    const {left,top,width,height} = event.target.getBoundingClientRect();
    send({link:{href,outside:event.ctrlKey,box:{left,top,width,height}}});
  }
  // A form has no address to go to. The app gets the values, but only after a press of the user. A script that handles
  // the form itself comes first.
  addEventListener('submit',event => {
    if (event.defaultPrevented) return;
    event.preventDefault();
    if (!navigator.userActivation.isActive) return;
    const values = [...new FormData(event.target,event.submitter)].map(([name,value]) => [name,typeof value === 'string' ? value : value.name]);
    send({form:values});
  });
  // The height of the content, for a page that stands in a text.
  const sizes = new ResizeObserver(() => {
    const {body,documentElement} = document;
    send({size:Math.max(documentElement.getBoundingClientRect().height,body?.scrollHeight ?? 0)});
  });
  addEventListener('DOMContentLoaded',() => {
    sizes.observe(document.documentElement);
    if (document.body) sizes.observe(document.body);
  });
  begin();
}
// The source also has to stand in a script of Circus itself. Only strict functions are hidden from the scripts of the
// page: else a replaced JSON.stringify gets the function that called it, and with it the way to send.
const script = secret => `(() => {'use strict';${source}(${connect})(startInside,${shortcuts.keyReader},${JSON.stringify(sharedKeys())},'${secret}')})()`.replaceAll('</script','<\\/script');

/** name: for a screen reader. onMessage(message) gets what the page tells. onLeave(): the page went to another address. */
module.exports = function createFrame({name,onMessage,onLeave}) {
  const frame = document.createElement('iframe'),asked = new Map(),secret = crypto.randomUUID();
  // Without "allow-forms" a script of the page does not hear of a form that the user sends.
  frame.setAttribute('sandbox','allow-scripts allow-forms');
  frame.title = name;
  let page = '',greeted = false,restarts = 0,serial = 0,shown,pressed,late;
  const point = link => frame.dispatchEvent(new CustomEvent('frame-link',{bubbles:true,detail:link}));
  function start() {
    greeted = false;
    late = clearTimeout(late);
    frame.srcdoc = page;
  }

  function listen({source,data}) {
    if (source !== frame.contentWindow || !data?.circus || data.secret !== secret) return;
    const {picture,...message} = data.circus;
    if (picture) {
      asked.get(picture.number)?.(/^data:image\//.test(picture.url) ? picture.url : '');
      asked.delete(picture.number);
    }
    if (message.shortcut && !sharedKeys().includes(shortcuts.chord(message.shortcut))) return;
    if (message.hello) {
      sendKeys();
      greeted = !late;
      late = clearTimeout(late);
    }
    if (message.over !== undefined) {
      shown = message.over?.href;
      return void point(message.over);
    }
    // What shows at the press counts: until its click, a script can put another address there.
    if (message.press) pressed = {href:shown};
    if (message.press || message.turn) return void point(null);
    // A script can change the address between the look and the press. Then the first press only shows the new one.
    if (message.link) {
      const seen = pressed ? pressed.href : shown;
      pressed = null;
      if (message.link.href !== seen) {
        shown = message.link.href;
        return void point({href:shown,box:message.link.box,isUrgent:true});
      }
    }
    onMessage(message);
  }
  addEventListener('message',listen);
  // A page of ours says hello before it is whole. Another one never does.
  frame.onload = () => {
    if (greeted) return void (greeted = false);
    // The hello of a small page can come after its load.
    clearTimeout(late);
    late = setTimeout(() => {
      late = undefined;
      onLeave();
      if (page && restarts++ < RESTARTS) start();
    },HELLO_MS);
  };
  const tell = message => frame.contentWindow?.postMessage({circus:message},'*');
  const sendKeys = () => tell({keys:sharedKeys()});
  const stop = shortcuts.watch(sendKeys);
  return {
    element:frame,tell,
    /** Shows this document. A script of the app comes before all of its own. */
    show(html) {
      html.querySelectorAll('meta[http-equiv=content-security-policy i],base').forEach(element => element.remove());
      const rules = html.createElement('meta'),own = html.createElement('script');
      Object.assign(rules,{httpEquiv:'Content-Security-Policy',content:RULES});
      own.textContent = script(secret) + ';document.currentScript.remove()';
      html.head.prepend(rules,own);
      page = '<!doctype html>' + html.documentElement.outerHTML;
      restarts = 0;
      start();
    },
    picture:() => new Promise(resolve => {
      asked.set(++serial,resolve);
      tell({picture:serial});
    }),
    focus:() => frame.focus({preventScroll:true}),
    leave() {if (document.activeElement === frame) frame.blur()},
    close() {
      stop();
      clearTimeout(late);
      removeEventListener('message',listen);
      frame.remove();
    }
  };
};
