// The mark of an agent, for the tree and for the chat. It shares a module with the marks in brands.js.
const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
let harnessNames,piMark;
function setAgents({piLogo,harnesses}) {
  piMark = piLogo;
  harnessImages = brandImages(piLogo);
  harnessNames = new Map(harnesses.map(({id,name}) => [id,name]));
}
/** How the user knows the agent. */
const nameOfHarness = id => harnessNames?.get(id) ?? id;
module.exports = {harnessIcon,nameOfHarness,pairedMark,setAgents,harnessMarks,PI_MARK:() => piMark};
