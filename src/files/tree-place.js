// The place of the tree. With enough room it stands next to the page, and the user can fold it for good.
// Without the room it floats over the page and closes after a choice. `full` says that there is no page yet.
const sheet = require('phone/sheet'),{isPhone} = require('phone/index');

module.exports = function createTreePlace({root,toggle,box,tree,options,name,save,room,offered = () => true,full = () => false,before = () => {}}) {
  let beside = false, floating = false;
  function place() {
    const width = root.clientWidth;
    if (!width) return;
    before();
    // A phone on its side has the width, but it shows one panel.
    const fits = !isPhone && width >= room();
    if (fits !== beside) floating = false;
    beside = fits;
    const shown = full() || offered() && (beside ? options[name] !== false : floating);
    root.classList.toggle('tree-beside',beside);
    toggle.setAttribute('aria-expanded',String(shown));
    if (box.hidden !== shown) return;
    if (!shown) sheet.close(box);
    box.hidden = !shown;
    if (shown && floating) sheet.open(box,() => set(false));
    if (shown) tree().showCurrent();
  }
  function set(shown) {
    if (beside) {
      options[name] = shown;
      save();
    } else floating = shown;
    place();
  }
  new ResizeObserver(place).observe(root);
  toggle.onclick = () => {
    set(box.hidden);
    if (!beside && !box.hidden) tree().focus();
  };
  document.addEventListener('pointerdown',event => {
    // The names of the folders above a file lead into the tree.
    if (floating && !event.target.closest('.file-tree,.files-toggle,.file-path,.pop')) set(false);
  },true);
  return {
    place,
    beside:() => beside,
    show:() => set(true),
    leave() {
      if (!beside) set(false);
      toggle.focus({preventScroll:true});
    },
    // The tree goes away after a choice, and the keys work in the page.
    chosen(page) {
      if (beside) return;
      set(false);
      page.focus({preventScroll:true});
    }
  };
};
