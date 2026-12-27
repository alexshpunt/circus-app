// The mark of an agent, for the tree and for the chat. It shares a module with the marks in brands.js.
const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
let harnessNames;
function setAgents({piLogo,harnesses}) {
  harnessImages = brandImages(piLogo);
  harnessNames = new Map(harnesses.map(({id,name}) => [id,name]));
}
module.exports = {harnessIcon,setAgents};
