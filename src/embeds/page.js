// A page or a form that the agent wrote into its answer. It runs and takes comments as an HTML file in Files does
// (files/html.js), and is as high as its content.
const {wholePage,showPage} = require('files/html');
const pathFrom = require('links/path');
const LEAST = 24,MOST = 720,FIRST = 120;
const MOST_STEPS = 8,STEPS_MS = 1000; // a page that is always higher than its frame stops to grow
const START_MS = 1500; // a script that hangs does not hide its page
// The root selects the canvas, not the body. Both must follow the chat even when only the body sets its scheme.
// --ground is the paper for a snapshot of a transparent page (snapshots/still.js).
const LOOK = `
  :where(html){color-scheme:light dark;--ground:#f7f2e9;fill:currentColor}
  @media (prefers-color-scheme:dark){:where(html){--ground:#282828}}
  :where(body){margin:0;font:13.2px/18.7px "Segoe UI",system-ui,sans-serif;color:light-dark(#33312e,#fbf1c7)}
`;

/** The file of an address in a page of the answer. Such a page lies nowhere, and its addresses begin in the project. */
const OWN = '/answer.html';

/**
 * name, blob: the HTML file. Without a name it lies nowhere. isPart: it is a part of the answer and has the look of its text.
 * disk: the files of the chat, or nothing.
 */
async function readPage({name,isPart = false,blob,disk,project}) {
  const {html,used} = await wholePage(name || OWN,blob,{
    pathOf:(file,href) => pathFrom(file === OWN ? 'answer.html' : file,href,project()),
    read:disk ? disk.blob : async () => null,
    stampOf:disk ? disk.stampOf : async () => null
  });
  if (isPart) html.head.prepend(Object.assign(html.createElement('style'),{textContent:LOOK}));
  return {html,used,weight:html.documentElement.outerHTML.length};
}

/**
 * box: gets a page that readPage gave. comments: its document and its comments, see comments.js.
 * height: fixed, in pixels. likely: how high it was the last time.
 * open(href, outside): a link of the page. fill(values): the user sent a form. changed(work): work changes the height.
 * sized(height, isOpen): the page has this height now. isOpen: it is as high as its content, without a limit.
 * onCut(isCut): the limit hides a part of the page.
 */
function drawPage(box,{html},{comments,height,likely,isOpen = false,open,fill,changed,sized,onCut}) {
  const {doc} = comments,{page:element} = doc;
  const live = showPage(doc,{
    notes:() => comments.notes,drawing:() => comments.drawing,isPicking:comments.isPicking,stopPicking:comments.stopPicking,changed:comments.changed,
    lost(note) {
      if (note === comments.notes.active()) comments.notes.showGone(note);
    },
    follow:open,
    told({size,form}) {
      if (Array.isArray(form)) fill(form.filter(([name,value]) => typeof name === 'string' && typeof value === 'string'));
      if (size > 0) fit(Math.max(LEAST,Math.ceil(size)));
    }});
  // The wheel over a drawing moves the chat, because the page has no scroll of its own.
  doc.flows = true;
  // The frame takes the keys itself. A second stop before it would send each Shift+Tab back into the frame.
  doc.sheet.tabIndex = -1;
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
  live.load(html.cloneNode(true));
  box.replaceChildren(element);
  comments.started(live);
  return {open(next) {
    isOpen = next;
    if (content) fit(content);
  },close() {
    clearTimeout(timer);
    live.close();
  }};
}
module.exports = {readPage,drawPage};
