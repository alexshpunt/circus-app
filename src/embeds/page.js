// A page or a form that the agent wrote into its answer. It runs in the frame of the HTML files (live-page/frame.js), and
// is as high as its content.
const createFrame = require('live-page/frame');
const {wholePage} = require('files/html');
const pathFrom = require('links/path');
const LEAST = 24,MOST = 720,FIRST = 120;
const MOST_STEPS = 8,STEPS_MS = 1000; // a page that is always higher than its frame stops to grow
const START_MS = 1500; // a script that hangs does not hide its page
// A part of a page has no look of its own, so it gets the one of the text around it. Styles of the page win.
const LOOK = 'html{color-scheme:light}body{margin:0;font:13.2px/18.7px "Segoe UI",system-ui,sans-serif;color:#33312e}';

/** The file of an address in a page of the answer. Such a page lies nowhere, and its addresses begin in the project. */
const OWN = '/answer.html';

/** name, blob: the HTML file. Without a name the page is a part of the answer. disk: the files of the chat, or nothing. */
async function readPage({name,blob,disk,project}) {
  const {html,used} = await wholePage(name || OWN,blob,{
    pathOf:(file,href) => pathFrom(file === OWN ? 'answer.html' : file,href,project()),
    read:disk ? disk.blob : async () => null,
    stampOf:disk ? disk.stampOf : async () => null
  });
  if (!name) html.head.prepend(Object.assign(html.createElement('style'),{textContent:LOOK}));
  return {html,used,weight:html.documentElement.outerHTML.length};
}

/**
 * box: gets the frame of a page that readPage gave. height: fixed, in pixels. likely: how high it was the last time.
 * open(href, outside): a link of the page. fill(values): the user sent a form. changed(work): work changes the height.
 * sized(height, isOpen): the page has this height now. isOpen: it is as high as its content, without a limit.
 * onCut(isCut): the limit hides a part of the page.
 */
function drawPage(box,{html},{name,height,likely,isOpen = false,open,fill,changed,sized,onCut}) {
  const {element,...frame} = createFrame({name:name || 'Page of the agent',
    onLeave() {},
    onMessage({link,shortcut,size,form}) {
      if (link) open(link.href,link.outside);
      if (shortcut) box.dispatchEvent(new KeyboardEvent('keydown',{key:shortcut.key,shiftKey:shortcut.shift,ctrlKey:true,bubbles:true,cancelable:true}));
      if (Array.isArray(form)) fill(form.filter(([name,value]) => typeof name === 'string' && typeof value === 'string'));
      if (size > 0) fit(Math.max(LEAST,Math.ceil(size)));
    }});
  const fixed = Math.min(height,1600);
  let content = 0,steps = 0,last = 0;
  function fit(size) {
    if (isOpen && size > content) {
      if (performance.now() - last > STEPS_MS) steps = 0;
      last = performance.now();
      if (++steps > MOST_STEPS) return;
    }
    content = size;
    settle(isOpen ? Math.max(content,fixed || 0) : height ? fixed : Math.min(MOST,content));
    onCut(content > (height ? fixed : MOST));
  }
  function settle(pixels) {
    clearTimeout(timer);
    changed(() => {
      element.style.height = pixels + 'px';
      element.classList.remove('starting');
      sized(pixels,isOpen);
    });
  }
  element.style.height = (height ? fixed : likely ?? FIRST) + 'px';
  // The place grows once, when the page knows its height, and not before.
  if (!height && !likely) element.classList.add('starting');
  const timer = setTimeout(settle,START_MS,height ? fixed : likely ?? FIRST);
  // In this order the frame does not load an empty page first.
  frame.show(html.cloneNode(true));
  box.replaceChildren(element);
  return {...frame,open(next) {
    isOpen = next;
    if (content) fit(content);
  },close() {
    clearTimeout(timer);
    frame.close();
  }};
}
module.exports = {readPage,drawPage};
