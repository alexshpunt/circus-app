// The order of the panels on a phone: the chats, one chat, its work, and one view of the work. A press, a swipe and the back of
// the phone go between them. The sidebar and the side panel stay the ones who know what is open, and this follows them.
const {isPhone} = require('phone/index');
const watchSwipes = require('phone/swipe'),createSlide = require('phone/slide'),keepStill = require('phone/still-page'),watchLongPress = require('phone/long-press');
// How far the list moves away below the chat.
const BEHIND = .3;

/**
 * page: the page that the phone opened. body: the box of the window. list: the element with the chats. area: the one with the chat in
 * use. isListOpen(), openList(isOpen): the sidebar. hasRows(), closeRows(): it shows the rows of a page, such as the settings. chat(): the window of the chat in use, or nothing while it loads.
 */
module.exports = function createPhone({page,body,list,area,isListOpen,openList,hasRows,closeRows,chat}) {
  if (!isPhone) return;
  body.classList.add('phone');
  keepStill(page);
  const work = () => chat()?.demo?.phone;
  const slide = createSlide(page,share => {
    list.style.transform = `translateX(${-share * BEHIND * 100}%)`;
    area.style.transform = share < 1 ? `translateX(${(1 - share) * 100}%)` : '';
    const place = share === 0 ? 'chats' : share === 1 ? 'chat' : 'between';
    if (body.dataset.place !== place) body.dataset.place = place;
  });

  // Each panel over the list has an entry in the history of the page, so the back of the phone leads one panel back.
  let level = page.history.state?.phone ?? 0,isGoing = false,hasTouched = false,hasJoined = false;
  // A chat that closes takes its sheets with it.
  const sheets = () => (page.phoneSheets ?? []).filter(({element}) => element.isConnected && element.ownerDocument.defaultView);
  const pages = () => chat()?.demo?.pages;
  // A page lies over the work of its chat.
  const inChat = () => isListOpen() ? 0 : 1 + (pages()?.isOpen() ? 0 : work()?.depth() ?? 0);
  const depth = () => (hasRows() ? 1 : 0) + inChat() + sheets().length;
  function follow() {
    // A phone skips the entries that a page made before the first touch. A state shares its history with the list of the states, and
    // a step back would open the state before it.
    if (isGoing || !hasTouched || page.isState) return;
    // No state: see above. checks/phone.cjs has it.
    const wanted = depth();
    while (level < wanted) page.history.pushState({phone:++level},'');
    if (level === wanted) return;
    isGoing = true;
    page.history.go(wanted - level);
  }
  page.addEventListener('popstate',event => {
    level = event.state?.phone ?? 0;
    const isOwn = isGoing;
    isGoing = false;
    // The user went back. The panels tell with follow() when they are there. The phone can show the way back itself.
    if (!isOwn && level < depth()) back(event.hasUAVisualTransition);
    else follow();
  });
  function meet(doc) {
    watchLongPress(doc);
    doc.addEventListener('pointerup',() => {
      hasTouched = true;
      follow();
    },true);
  }

  /** The list came or went, by a press or by the program. */
  function showList(isOpen, isAtOnce) {
    const next = isOpen ? 0 : 1;
    if (isOpen) {
      chat()?.document.activeElement?.blur();
      work()?.close();
    }
    if (isAtOnce) slide.put(next);
    else slide.to(next);
    follow();
  }
  function back(isAtOnce) {
    const sheet = sheets().at(-1);
    if (sheet) return sheet.close();
    if (isListOpen()) {
      if (hasRows()) closeRows();
      return;
    }
    if (pages()?.stepBack()) return follow();
    if (pages()?.isOpen() || !work()?.back(isAtOnce)) openList(true,isAtOnce);
  }
  function swipe(step) {
    const isOpen = isListOpen();
    if (isOpen && step > 0 && hasRows()) return {move() {},end(goesOn) {if (goesOn) closeRows()}};
    if (isOpen ? step > 0 : step < 0) return;
    chat()?.document.activeElement?.blur();
    return {
      move:share => slide.put(isOpen ? share : 1 - share),
      end(goesOn) {
        if (goesOn) openList(!isOpen);
        else slide.to(isOpen ? 0 : 1);
      }
    };
  }
  page.addEventListener('phone-sheets',follow);
  meet(page.document);
  watchSwipes(page.document,step => isListOpen() ? swipe(step) : undefined);
  slide.put(isListOpen() ? 0 : 1);
  if (page.history.state?.phone == null) page.history.replaceState({phone:level},'');

  return {
    showList,follow,back,
    /** A chat of the window loaded. */
    join(frame) {
      meet(frame.document);
      // Only the chat of the start shows its work again. A press on another one in the list opens the chat itself.
      if (hasJoined) frame.demo.phone?.close();
      hasJoined = true;
      // The chat moves its own work, and then the list.
      watchSwipes(frame.document,step => frame.demo.phone?.swipe(step) ?? swipe(step));
      const {phone} = frame.demo;
      if (!phone) return;
      phone.moved = follow;
      phone.leave = () => back();
    }
  };
};
