// On which side of the file the trees of the side panel stand: a section in the settings of a chat.
// All chats have the same side. The window keeps it: workspace/tree-side.js. The places are in tree-styles.js.
const NAMES = {left:'Left',right:'Right'};

/** choose(side): tells the window what the user chose. Returns {section, set(side)}: the section for chat-options.js and the function that moves the trees of this page. */
module.exports = function createTreeSide({choose}) {
  const {dataset} = document.documentElement,box = document.createElement('div');
  box.className = 'button-plate';
  box.innerHTML = Object.entries(NAMES).map(([side,name]) => `<button type="button" data-side="${side}" title="File tree on the ${side}">${name}</button>`).join('');
  const paint = () => {for (const button of box.children) button.setAttribute('aria-pressed',button.dataset.side === (dataset.treeSide ?? 'left'))};
  box.onclick = ({target}) => {
    const {side} = target.closest('button')?.dataset ?? {};
    if (side) choose(side);
  };
  return {section:{title:'File tree',scope:'all chats',box,paint},set(side) {
    dataset.treeSide = side;
    paint();
  }};
};
