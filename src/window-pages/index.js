// Pages that take the place of all chats of the window: Settings, and those of extensions. One is open at a time, and
// its rows are in the sidebar. The chat stays below as it was, and its agent works on. A page can also take only the place of
// the chat and leave the side panel next to it.
const PASSED = /^(Ctrl\+(Shift|Alt)\+|Ctrl\+[-+=0]$)/,PANEL_KEY = 'Ctrl+J';

/**
 * panel(): the side panel, or nothing without one. shown(isOpen): tells the window that a page opened, has other rows or
 * closed. It returns true when the window went back to another chat. moveTo(chat, open, keepFocus): see workspace/index.js.
 * search(): puts the cursor into the field of the sidebar.
 */
module.exports = function createWindowPages({backIcon,panel,shown,moveTo,search,focusChat,closeMenus}) {
  let current;
  const focus = () => {
    window.focus();
    current?.view.focus({preventScroll:true});
  };
  function open(page, keepFocus) {
    // The window hears only of the new page, or it would go back from the old one first.
    if (current !== page) hide();
    closeMenus();
    current = page;
    page.view.hidden = page.keepsChat;
    if (!page.keepsChat) document.body.classList.add(page.isBeside ? 'page-beside' : 'page-open');
    if (page.isBeside && !page.keepsChat) panel().hostPage(page.head);
    shown(true);
    showPage();
    page.opened?.();
    // opened() can close the page, or move it to another chat.
    if (current === page && !keepFocus) page.keepsChat ? focusChat() : focus();
  }
  /** The panel does not lie over the page that the user asks for. */
  function showPage() {
    if (current?.isBeside && !current.keepsChat) panel().showChat();
  }
  function hide() {
    if (!current) return false;
    const {view,isBeside,keepsChat,closed} = current;
    // A text that is still in the field is a change too.
    if (view.contains(document.activeElement)) document.activeElement.blur();
    view.hidden = true;
    current = undefined;
    document.body.classList.remove('page-open','page-beside');
    if (isBeside && !keepsChat) panel().hostPage();
    closed?.();
    return true;
  }
  /** Returns true when the window went back to another chat. */
  const leave = () => hide() && shown(false);
  function close() {
    if (current && !leave()) focusChat();
  }
  return {
    close,leave,focus,
    /** Something lies over the chat. */
    isOpen:() => !!current && !current.keepsChat,
    /** The open page has only its rows in the sidebar. */
    keepsChat:() => !!current?.keepsChat,
    /** The side panel stays next to the open page. */
    isBeside:() => !!current?.isBeside,
    /** What the sidebar shows while the page is open. Nothing when an error in rows() took the page away. */
    rows() {
      const page = current,rows = page.rows();
      return page === current && {title:page.title,...rows};
    },
    /** Where a row of the sidebar can go by a drag: {describe(id), hint(x, y, id), join(id, target), clearHint()}, or nothing. */
    landing:() => current?.landing,
    choose(id) {
      showPage();
      current?.choose(id);
    },
    /**
     * rows(): {groups: [{name, look, note, rows: [{id, name, about, icon, chat, state, word, title, search, chosen}]}], empty, searches}.
     * look: {icon, color} of a project. icon: a name from sidebar/icon-library.js. chat: the ID of the chat whose
     * icon the row has instead. about: a second line. state: "needs" or "failed". empty: the text without rows.
     * searches: the hint of a search field over the rows, or nothing without a field. It also finds the text in search of a row.
     * A group and a row can also have buttons: [{icon, name, run}], which show under the pointer. icon: a name from
     * sidebar/icons.js. run() can answer {text, restore}: the sidebar says what happened, with Undo.
     * buttonsOf(ids): the buttons of a group while the field shows only these rows of it.
     * besidePanel: the page takes only the place of the chat, and the user can work in the side panel next to it.
     * choose(id): the user chose a row, or the page opens without one and id is undefined. takeEscape(): returns true when the page used the key itself.
     * opened(), closed(): the page came into view, or went away.
     */
    add({id,title,rows,choose,takeEscape,opened,closed,besidePanel = false,landing}) {
      const view = document.createElement('section'),head = document.createElement('header'),back = document.createElement('button');
      Object.assign(view,{id,className:'window-page',hidden:true,tabIndex:-1});
      view.setAttribute('aria-label',title);
      Object.assign(back,{className:'icon-button page-back',title:'Back to the chat (Esc)',innerHTML:backIcon,onclick:close});
      back.setAttribute('aria-label','Back to the chat');
      head.className = 'pane-head page-head';
      head.append(back);
      view.append(head);
      const isBeside = besidePanel && !!panel();
      (isBeside ? document.getElementById('main') : document.body).append(view);
      const page = {view,head,title,rows,choose,takeEscape,opened,closed,isBeside,landing,keepsChat:false},isOpen = () => current === page;
      return {
        view,head,isOpen,
        open:keepFocus => open(page,keepFocus),
        /** Goes on in another chat, whose open() shows the same page. Returns whether this chat is already the one. */
        moveTo:(chat, open, keepFocus) => moveTo(chat,open,keepFocus) ?? true,
        /**
         * The next open() shows only the rows of the page in the sidebar, and the chat stays with its side panel. The
         * keys go to the chat then.
         */
        keepChat(on) {
          if (page.keepsChat === on) return;
          if (isOpen()) leave();
          page.keepsChat = on;
        },
        close() {if (isOpen()) close()},
        /** The keys go to the field over the rows of the open page. */
        search() {if (isOpen()) search()},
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
      if (!current || current.keepsChat) return false;
      if (name !== 'Esc') return !PASSED.test(name) && !(current.isBeside && name === PANEL_KEY);
      const isHandled = event.defaultPrevented;
      event.preventDefault();
      // From the panel the first press leads back to the page.
      if (current.isBeside && panel().holds(event.target)) {
        if (!isHandled) focus();
        return true;
      }
      if (!current.takeEscape?.()) close();
      return true;
    }
  };
};
