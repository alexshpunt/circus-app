// A new window has one empty chat and no projects.
const sampleFolders = [];
function sampleAgents() {}
function example(initial) {
  const main = topic(initial.title || 'New chat');
  main.main = true;
  return {root:node('root','top level',[main]),selected:main,answered:{},agents:true};
}
