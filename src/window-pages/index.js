// Pages that take the place of all chats of the window: Settings, and those of extensions. One is open at a time, and
// its rows are in the sidebar. The chat stays below as it was, and its agent works on.
const PASSED = /^(Ctrl\+(Shift|Alt)\+|Ctrl\+[-+=0]$)/;

/** shown(isOpen): tells the window that a page opened, has other rows or closed. */
module.exports = function createWindowPages({backIcon,shown,focusChat,closeMenus}) {
  let current;
  const focus = () => {
    window.focus();
    current?.view.focus({preventScroll:true});
  };
  function open(page) {
    if (current !== page) leave();
    closeMenus();
    current = page;
    page.view.hidden = false;
    document.body.classList.add('page-open');
    shown(true);
    focus();
  }
  function leave() {
    if (!current) return;
    const {view} = current;
    // A text that is still in the field is a change too.
    if (view.contains(document.activeElement)) document.activeElement.blur();
    view.hidden = true;
    current = undefined;
    document.body.classList.remove('page-open');
    shown(false);
  }
  function close() {
    if (!current) return;
    leave();
    focusChat();
  }
  return {
    close,leave,focus,
    isOpen:() => !!current,
    /** What the sidebar shows while the page is open. Nothing when an error in rows() took the page away. */
    rows() {
      const page = current,rows = page.rows();
      return page === current && {title:page.title,...rows};
    },
    choose:id => current?.choose(id),
    /**
     * rows(): {groups: [{name, look, note, rows: [{id, name, about, icon, chat, state, word, title, search, chosen}]}], empty, searches}.
     * look: {icon, color} of a project. icon: a name from sidebar/icon-library.js. chat: the ID of the chat whose
     * icon the row has instead. about: a second line. state: "needs" or "failed". empty: the text without rows.
     * searches: the hint of a search field over the rows, or nothing without a field. It also finds the text in search of a row.
     * A group and a row can also have buttons: [{icon, name, run}], which show under the pointer. icon: a name from
     * sidebar/icons.js. run() can answer {text, restore}: the sidebar says what happened, with Undo.
     * buttonsOf(ids): the buttons of a group while the field shows only these rows of it.
     * choose(id): the user chose a row. takeEscape(): returns true when the page used the key itself.
     */
    add({id,title,rows,choose,takeEscape}) {
      const view = document.createElement('section'),head = document.createElement('header'),back = document.createElement('button');
      Object.assign(view,{id,className:'window-page',hidden:true,tabIndex:-1});
      view.setAttribute('aria-label',title);
      Object.assign(back,{className:'icon-button page-back',title:'Back to the chat (Esc)',innerHTML:backIcon,onclick:close});
      back.setAttribute('aria-label','Back to the chat');
      head.className = 'pane-head page-head';
      head.append(back);
      view.append(head);
      document.body.append(view);
      const page = {view,title,rows,choose,takeEscape},isOpen = () => current === page;
      return {
        view,head,isOpen,
        open:() => open(page),
        close() {if (isOpen()) close()},
        /** The rows changed. */
        update() {if (isOpen()) shown(true)},
        remove() {
          if (isOpen()) leave();
          view.remove();
        }
      };
    },
    // The shortcuts of the chat wait. Those of the window go on. Returns whether the key ends here.
    takeKey(event, name) {
      if (!current) return false;
      if (name !== 'Esc') return !PASSED.test(name);
      event.preventDefault();
      if (!current.takeEscape?.()) close();
      return true;
    }
  };
};
