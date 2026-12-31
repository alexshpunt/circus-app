// How a folded card shows what is in it. Each choice is for all windows, and the first value is the default.
function createLook(key, values) {
  let look = values[0];
  const read = () => {
    // A page in a sandbox has no storage.
    try {look = values.find(value => value === localStorage.getItem(key)) ?? values[0]} catch {}
  };
  read();
  // Another window changed it.
  addEventListener('storage',event => {
    if (event.key !== key) return;
    read();
    if (state) render();
  });
  return [() => look,next => {
    look = next;
    try {localStorage.setItem(key,look)} catch {}
    render();
  }];
}
// The helpers of a chat: 'line' is a second line with their icons, 'stack' has their cards under it.
const [helperLook,setHelperLook] = createLook('circus.helper-look',['line','stack']);
// The chats of a project: 'line' is the same second line, 'name' has only the row of the project.
const [projectLook,setProjectLook] = createLook('circus.project-look',['line','name']);
// The moving figure of a clown in its chat. The chats read it from here.
const FIGURE = 'circus.clown-figure',[clownFigure,keepClownFigure] = createLook(FIGURE,['on','off']);
const paintFigures = () => {for (const frame of shell.frames()) frame.contentWindow?.demo?.clownFigure?.paint()};
function setClownFigure(value) {
  keepClownFigure(value);
  paintFigures();
}
addEventListener('storage',({key}) => {if (key === FIGURE) paintFigures()});
