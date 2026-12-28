// A page or a form that the agent wrote into its answer. It runs in the frame of the HTML files (live-page/frame.js), and
// is as high as its content.
const createFrame = require('live-page/frame');
const {wholePage} = require('files/html');
const pathFrom = require('links/path');
const LEAST = 24,MOST = 720;
// A part of a page has no look of its own, so it gets the one of the text around it. Styles of the page win.
const LOOK = 'html{color-scheme:light}body{margin:0;font:13.2px/18.7px "Segoe UI",system-ui,sans-serif;color:#33312e}';

/** The file of an address in a page of the answer. Such a page lies nowhere, and its addresses begin in the project. */
const OWN = '/answer.html';

/**
 * box: gets the frame. name, blob: the HTML file. Without a name the page is a part of the answer.
 * height: fixed, in pixels. disk: the files of the chat, or nothing. project(): its folder.
 * open(href, outside): a link of the page. fill(values): the user sent a form. changed(work): work changes the height.
 */
module.exports = async function drawPage(box,{name = '',blob,height,disk,project,open,fill,changed}) {
  const from = name || OWN;
  const {html} = await wholePage(from,blob,{
    pathOf:(file,href) => pathFrom(file === OWN ? 'answer.html' : file,href,project()),
    read:disk ? disk.blob : async () => null,
    stampOf:disk ? disk.stampOf : async () => null
  });
  if (!box.isConnected) return;
  if (!name) html.head.prepend(Object.assign(html.createElement('style'),{textContent:LOOK}));
  const frame = createFrame({name:name || 'Page of the agent',
    onLeave() {},
    onMessage({link,shortcut,size,form}) {
      if (link) open(link.href,link.outside);
      if (shortcut) box.dispatchEvent(new KeyboardEvent('keydown',{key:shortcut.key,shiftKey:shortcut.shift,ctrlKey:true,bubbles:true,cancelable:true}));
      if (Array.isArray(form)) fill(form.filter(([name,value]) => typeof name === 'string' && typeof value === 'string'));
      if (size > 0 && !height) changed(() => {frame.element.style.height = Math.min(MOST,Math.max(LEAST,Math.ceil(size))) + 'px'});
    }});
  frame.element.style.height = (height ? Math.min(height,1600) : 120) + 'px';
  box.replaceChildren(frame.element);
  frame.show(html);
  return frame;
};
