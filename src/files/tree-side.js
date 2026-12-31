// On which side of the file the trees of the side panel stand: the menu behind the three dots of a tree.
// All chats have the same side. The window keeps it: workspace/tree-side.js. The places are in tree-styles.js.
const NAMES = {left:'Tree on the left',right:'Tree on the right'};

/** choose(side): tells the window what the user chose. Returns {open(anchor), set(side)}: the menu at a button and the function that moves the trees of this page. */
module.exports = function createTreeSide({Pop,choose}) {
  const {dataset} = document.documentElement;
  return {
    open(anchor) {
      if (Pop.anchor === anchor) return Pop.close();
      const side = dataset.treeSide ?? 'left';
      Pop.open({anchor,align:'right',width:176,items:Object.entries(NAMES).map(([value,name]) => ({name,value,current:value === side,check:value === side})),
        onPick:({value}) => choose(value)});
    },
    set(side) {
      dataset.treeSide = side;
    }
  };
};
