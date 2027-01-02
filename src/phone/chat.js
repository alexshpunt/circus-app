// The work of a chat on a phone: the list of its views, and one view. The side panel keeps what is open, and this moves it.
const {isPhone} = require('phone/index');
const createSlide = require('phone/slide'),backButton = require('phone/back-button');
const WORK = 'docNew';
const PULL = 24; // px

/** panels: the side panel. isHome(): a new chat has no work yet. */
module.exports = function createPhoneChat({main,chatHeader,panelHeader,title,toggle,panels,isHome,composerIcon}) {
  if (!isPhone) return;
  document.head.append(Object.assign(document.createElement('style'),{textContent:require('phone/chat-styles') + require('phone/work-styles')}));
  document.body.classList.add('phone');
  title.classList.add('phone-title');
  toggle.title = 'Work of this chat';
  toggle.setAttribute('aria-label',toggle.title);
  const name = Object.assign(document.createElement('span'),{className:'phone-name'});
  // fromWork: the view opened from the list of the work, so Back leads there.
  let shown = '',fromWork = false,under,isMoving = false;
  const slide = createSlide(window,share => main.style.setProperty('--work-x',share * 100 + '%'));
  const phone = {moved() {},renamed,leave() {},depth,back,swipe,changed,close:() => shown && panels.close()};
  chatHeader.prepend(backButton('Back to the chats',() => phone.leave()));
  panelHeader.prepend(backButton('Back',() => back()),name);

  // The keyboard takes the lower half of the page. A finger that pulls the messages down puts it away.
  let tallest = innerHeight,wide = innerWidth,pulledFrom;
  addEventListener('resize',() => {
    tallest = innerWidth === wide ? Math.max(tallest,innerHeight) : innerHeight;
    wide = innerWidth;
    document.body.classList.toggle('phone-keys',innerHeight < tallest * .75);
  });
  const paintOpen = require('phone/open-tabs')({view:panels.listOfViews(),rows:panels.openTabs,open:panels.openTab,close:panels.closeTab,composerIcon});
  // Where the chat works has no room below the field.
  panels.listOfViews().prepend(main.querySelector('#sessionInfo'));
  const messages = main.querySelector('#chat');
  messages.addEventListener('touchstart',({touches:[{screenY}]}) => {pulledFrom = screenY},{passive:true});
  messages.addEventListener('touchmove',({touches:[{screenY}]}) => {
    // No state: a state has no finger and no keyboard.
    if (screenY - pulledFrom > PULL && document.body.classList.contains('phone-keys')) document.activeElement?.blur();
  },{passive:true});

  /** A view has another name now, such as a web page. */
  function renamed(key) {
    // No state: a web page of a state has one name.
    if (key === shown && key !== WORK) name.textContent = panels.nameOf(key);
  }
  function depth() {
    return !shown ? 0 : shown !== WORK && fromWork ? 2 : 1;
  }
  function setMoving(value) {
    isMoving = value;
    main.classList.toggle('phone-moves',value);
    if (value) return;
    under?.remove();
    under = undefined;
  }
  // A picture of the list of the work, for the time in which a view moves over it.
  function putListBelow() {
    under?.remove();
    under = document.createElement('div');
    under.className = 'phone-under';
    under.inert = true;
    const header = panelHeader.cloneNode(true),list = panels.listOfViews().cloneNode(true);
    header.querySelector('.phone-name').textContent = 'Work';
    list.hidden = false;
    under.append(header,list);
    main.append(under);
  }
  async function slideIn() {
    setMoving(true);
    slide.put(1);
    await slide.to(0);
    setMoving(false);
  }
  /** The panel shows another view, or nothing. */
  function changed(key) {
    if (key === shown) return;
    const before = shown;
    shown = key;
    if (key === WORK) paintOpen();
    name.textContent = key === WORK ? 'Work' : key && panels.nameOf(key);
    // The way back shows the list below the view already.
    if (!isMoving && key && before === WORK) fromWork = true;
    else if (!isMoving && !before || !key) fromWork = false;
    // What a page shows from its start does not move.
    if (!isMoving && key && navigator.userActivation?.hasBeenActive !== false) {
      if (before === WORK) putListBelow();
      if (key !== WORK || !before) slideIn();
    }
    phone.moved();
  }
  function goBack() {
    if (depth() === 2) {
      fromWork = false;
      panels.openWork();
    } else panels.close();
  }
  function startBack() {
    if (depth() === 2) putListBelow();
    setMoving(true);
  }
  /** One step back. Returns false when the chat itself is on the screen. */
  function back(isAtOnce) {
    if (!shown) return false;
    if (isMoving) return true;
    if (isAtOnce) {
      setMoving(true);
      goBack();
      setMoving(false);
      return true;
    }
    startBack();
    finishBack();
    return true;
  }
  async function finishBack() {
    await slide.to(1);
    goBack();
    slide.put(0);
    setMoving(false);
  }
  async function returnWork() {
    await slide.to(0);
    setMoving(false);
  }
  /** See phone/swipe.js. Nothing when the swipe belongs to the list of the chats. */
  function swipe(step) {
    if (isMoving || document.body.matches('.page-open,.page-beside')) return;
    if (shown) {
      if (step < 0) return {move() {},end() {}};
      startBack();
      return {move:share => slide.put(share),end:goesOn => goesOn ? finishBack() : returnWork()};
    }
    if (step > 0 || isHome()) return;
    document.activeElement?.blur();
    setMoving(true);
    slide.put(1);
    panels.openWork();
    return {move:share => slide.put(1 - share),end:goesOn => goesOn ? returnWork() : finishBack()};
  }
  return phone;
};
