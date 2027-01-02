// The mark of an agent, for the tree and for the chat. It shares a module with brands.js.
const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
let harnessNames;
function setAgents({harnesses}) {
  harnessNames = new Map(harnesses.map(({id,name}) => [id,name]));
  harnessShapes = new Map(harnesses.filter(({shape}) => shape).map(({id,shape}) => [id,shape]));
}
/** The mark of an added agent that is not in the pack: only its shape counts, in the color of the text. src: a data URL. */
function shapeMark(src, name) {
  const mask = /^data:image\/[\w.+-]+;base64,[A-Za-z0-9+/=]+$/.test(src) ? src : '';
  return `<svg class="harness" ${name ? `role="img" aria-label="${esc(name)}"` : 'aria-hidden="true"'} viewBox="0 0 16 16" style="background:currentColor;mask:url(${mask}) center/contain no-repeat"></svg>`;
}
/** Whether the pack has a mark of this agent. */
const hasMark = id => Object.hasOwn(harnessMarks.line,id);
/** How the user knows the agent. */
const nameOfHarness = id => harnessNames?.get(id) ?? id;
module.exports = {harnessIcon,nameOfHarness,pairedMark,shapeMark,hasMark,setAgents,harnessMarks};
