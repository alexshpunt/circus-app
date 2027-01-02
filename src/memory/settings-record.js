// A record in Settings, and from there its catalog, its project and the records that it names. These are the pages of the tab
// Memory. Here they show the memory of this computer and belong to no chat.
const {create,createPressGuard} = require('memory/dom');
const createPages = require('memory/page'),createPlaces = require('memory/places');

/**
 * box: the page of the settings. main: its content, which goes away meanwhile. chat(), find(): the client, see memory/index.js.
 * settingsStep: see settings/index.js. For the other needs see memory/page.js.
 */
module.exports = function createSettingsRecord({box,main,settingsStep,chat,find,...needs}) {
  const page = create('div',{className:'memory-page',tabIndex:-1,hidden:true}),past = [];
  let client,unsubscribe,current,finish,drawn;
  const places = createPlaces({chat,client:() => client,icon:needs.icon});
  const pages = createPages({chat,client:() => client,places,go,needs,source(by) {
    const found = needs.chatOf(by);
    if (found) found.open();
    else needs.toast('This chat is closed. Settings → History has the deleted chats');
  }});
  const press = createPressGuard(page,() => draw());
  box.append(page);

  function draw(isMoved = false) {
    if (page.hidden || !isMoved && press.waits()) return;
    press.drawn();
    const isReady = client.state() === 'here',content = JSON.stringify([client.state(),client.error(),current.key,isReady && pages.print(current)]);
    if (content === drawn) return;
    drawn = content;
    const hadFocus = pages.isActing() || page.contains(document.activeElement);
    page.replaceChildren(...isReady ? pages.draw(current) : pages.missing());
    if (hadFocus && !isMoved) (page.querySelector('.memory-actions button') ?? page).focus({preventScroll:true});
  }
  function moveTo(place, top) {
    current = place;
    draw(true);
    page.focus({preventScroll:true});
    box.parentElement.scrollTop = top;
  }
  function go(place) {
    if (place === current) return;
    past.push({place:current,top:box.parentElement.scrollTop});
    moveTo(place,0);
  }
  function back() {
    const last = past.pop();
    if (last) moveTo(last.place,last.top);
    else close();
  }
  function close() {
    unsubscribe();
    past.length = 0;
    drawn = undefined;
    page.hidden = true;
    main.hidden = false;
    finish();
  }
  return {
    open(number) {
      client = find();
      unsubscribe = client.subscribe(() => draw());
      finish = settingsStep(box,'Records',close,back);
      main.hidden = true;
      page.hidden = false;
      moveTo(places.to.record(number),0);
    }
  };
};
