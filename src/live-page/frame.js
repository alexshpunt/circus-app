// Runs the text of an HTML page in a frame. Its scripts work, but the frame has an origin of its own, so they reach
// neither Circus nor its storage. The Windows app refuses all requests to the web from there.
const source = require('live-page/source');
// The tab keys of the app (src/tabs/keys.js) work in the page too, as in a site.
const TAB_KEY = /^(t|w|Tab|PageUp|PageDown|F4|[1-9])$/i;
// A script of the page can read all that stands in it. A WebSocket does not come to the Windows app, so the page itself has
// to refuse the web. No rule covers calls to other computers, so connect() takes them away.
const RULES = `default-src data: blob: 'unsafe-inline' 'unsafe-eval'; form-action 'none'`;
const RESTARTS = 3;

// Runs in the frame, before the page has its first element. The scripts of the page can send messages too, but they do not
// know the secret. They can also replace `parent` and play events.
function connect(startInside,TAB_KEY,secret) {
  const app = parent;
  for (const name of ['RTCPeerConnection','webkitRTCPeerConnection']) delete window[name];
  const send = message => app.postMessage({circus:message,secret},'*');
  const {take,begin} = startInside({send});
  addEventListener('message',event => {if (event.source === app && event.data?.circus) take(event.data.circus)});
  addEventListener('keydown',event => {
    if (!event.isTrusted || event.defaultPrevented || !event.ctrlKey || event.altKey || !TAB_KEY.test(event.key)) return;
    event.preventDefault();
    send({shortcut:{key:event.key,shift:event.shiftKey}});
  });
  // The page has no address of its own, so the app follows its links.
  addEventListener('click',event => {
    const href = event.target.closest?.('a[href]')?.getAttribute('href');
    if (event.defaultPrevented || !href || /^(javascript|data|blob):/i.test(href)) return;
    event.preventDefault();
    if (!href.startsWith('#')) return void (event.isTrusted && send({link:{href,outside:event.ctrlKey}}));
    const name = decodeURIComponent(href.slice(1)),target = document.getElementById(name) ?? document.getElementsByName(name)[0];
    if (target) target.scrollIntoView();
    else if (!name || name === 'top') scrollTo(0,0);
  });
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
const script = secret => `(() => {'use strict';${source}(${connect})(startInside,${TAB_KEY},'${secret}')})()`.replaceAll('</script','<\\/script');

/** name: for a screen reader. onMessage(message) gets what the page tells. onLeave(): the page went to another address. */
module.exports = function createFrame({name,onMessage,onLeave}) {
  const frame = document.createElement('iframe'),asked = new Map(),secret = crypto.randomUUID();
  // Without "allow-forms" a script of the page does not hear of a form that the user sends.
  frame.setAttribute('sandbox','allow-scripts allow-forms');
  frame.title = name;
  let page = '',greeted = false,restarts = 0,serial = 0;
  function start() {
    greeted = false;
    frame.srcdoc = page;
  }

  function listen({source,data}) {
    if (source !== frame.contentWindow || !data?.circus || data.secret !== secret) return;
    const {picture,...message} = data.circus;
    if (picture) {
      asked.get(picture.number)?.(/^data:image\//.test(picture.url) ? picture.url : '');
      asked.delete(picture.number);
    }
    if (message.hello) greeted = true;
    onMessage(message);
  }
  addEventListener('message',listen);
  // A page of ours says hello before it is whole. Another one never does.
  frame.onload = () => {
    if (greeted) return void (greeted = false);
    onLeave();
    if (page && restarts++ < RESTARTS) start();
  };
  const tell = message => frame.contentWindow?.postMessage({circus:message},'*');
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
      removeEventListener('message',listen);
      frame.remove();
    }
  };
};
