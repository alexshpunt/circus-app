// The work of a chat on a phone: the list of its views, and one view. The side panel keeps what is open, and this moves it.
const {isPhone} = require('phone/index');
const createSlide = require('phone/slide'),backButton = require('phone/back-button');
const WORK = 'docNew';
const PULL = 24; // px

/** panels: the side panel. isHome(): a new chat has no work yet. */
module.exports = function createPhoneChat({main,chatHeader,panelHeader,title,toggle,panels,isHome}) {
  if (!isPhone) return;
  document.head.append(Object.assign(document.createElement('style'),{textContent:require('phone/chat-styles')}));
  document.body.classList.add('phone');
  title.classList.add('phone-title');
  toggle.title = 'Work of this chat';
  const name = Object.assign(document.createElement('span'),{className:'phone-name'});
  // fromWork: the view opened from the list of the work, so Back leads there.
  let shown = '',fromWork = false,under,isMoving = false;
  const slide = createSlide(window,share => main.style.setProperty('--work-x',share * 100 + '%'));
  const phone = {moved() {},leave() {},depth,back,swipe,changed,close:() => shown && panels.close()};
  chatHeader.prepend(backButton('Back to the chats',() => phone.leave()));
  panelHeader.prepend(backButton('Back',() => back()),name);

  // The keyboard takes the lower half of the page. A finger that pulls the messages down puts it away.
  let tallest = innerHeight,wide = innerWidth,pulledFrom;
  addEventListener('resize',() => {
    tallest = innerWidth === wide ? Math.max(tallest,innerHeight) : innerHeight;
    wide = innerWidth;
    document.body.classList.toggle('phone-keys',innerHeight < tallest * .75);
  });
  const messages = main.querySelector('#chat');
  messages.addEventListener('touchstart',({touches:[{screenY}]}) => {pulledFrom = screenY},{passive:true});
  messages.addEventListener('touchmove',({touches:[{screenY}]}) => {
    // No state: a state has no finger and no keyboard.
    if (screenY - pulledFrom > PULL && document.body.classList.contains('phone-keys')) document.activeElement?.blur();
  },{passive:true});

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
    name.textContent = key === WORK ? 'Work' : key && panels.nameOf(key);
    // The way back shows the list below the view already.
    if (!isMoving && key && navigator.userActivation?.hasBeenActive !== false) {
      if (before === WORK) {
        fromWork = true;
        putListBelow();
      } else if (!before) fromWork = false;
      if (key !== WORK || !before) slideIn();
    }
    if (!key) fromWork = false;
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
    if (isMoving) return;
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
