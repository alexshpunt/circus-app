// A new chat starts with the choices of the last launch: in a project with those of that project, at the
// top level with those of any chat.
let lastAnywhere;
function rememberLaunch(item, choice) {
  const project = projectOf(item);
  if (project !== state.root) project.lastLaunch = choice;
}
function startOf({parent}) {
  if (parent === state.root) return lastAnywhere() ?? {folder:'~'};
  // The folder of another project would be wrong here.
  return parent.lastLaunch ?? {...lastAnywhere(),...defaultFolder(parent)};
}
// The folder of a project is on the machine where its next chat starts.
const machineOf = project => project.lastLaunch?.machine ?? lastAnywhere()?.machine;
const defaultFolder = project => ({folder:project.path || '~',from:undefined});
function changeDefaultFolder(project, path) {
  if (path === project.path) return;
  project.path = path;
  if (project.lastLaunch) project.lastLaunch = {...project.lastLaunch,...defaultFolder(project)};
  shell.followLastLaunch();
}
