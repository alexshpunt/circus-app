// Real web pages in the views of a chat. The Windows app paints each one above its place, and this keeps it there.
const keepPlace = require('web-pages/place');

/** pages: the link to the Windows app, see windows.js. zoom: the zoom of the chat. */
module.exports = ({pages,zoom}) => ({
  openOutside:pages.openOutside,
  /**
   * Opens a page over an element. The page closes when the element leaves the document.
   * script: the text of a script for each document of the page. opened: the number of a page that another page
   * opened. It has its address and its script already. aside: whether the view shows the page itself for now. The real
   * one lives on behind it. later: the page starts when the user sees its place for the first time.
   * onState({url, title, loading, failed, back, forward}): failed says that the page at this address did not load.
   * onMessage(what the script sent), onSilent(): no script runs in the page, onOpen(number of a page that this one
   * opened), onClose(): the page has closed, because it asked for that or its element left the document. It does not run
   * after close().
   */
  connect(place,{script = null,opened,aside,later = false,onState,onMessage,onSilent,onOpen,onClose}) {
    const asked = [];
    let isOpen = true;
    const events = {
      state:onState,silent:onSilent,closed:end,
      site:({message}) => onMessage?.(message),
      window:({opened:number}) => onOpen?.(number),
      picture:({url}) => asked.shift()?.(url),
      // A press in the page closes the menus here and makes its pane the active one, as a press on any view.
      focus() {
        place.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
        // The popups of the kit wait for this one.
        place.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}));
      },
      key({key,shift,alt}) {
        place.dispatchEvent(new KeyboardEvent('keydown',{key,...(key === 'f' && {code:'KeyF'}),ctrlKey:true,shiftKey:shift,altKey:alt,bubbles:true,cancelable:true}));
      }
    };
    const page = pages.connect((event,data) => events[event]?.(data),opened);
    // What a page gets before it starts.
    let waiting = [];
    function start() {
      // The app gives this script to the next page that opens.
      if (!opened) {
        pages.prepare(script);
        page.post('open');
      }
      const early = waiting;
      waiting = null;
      for (const [op,data] of early) page.post(op,data);
    }
    if (!later) start();

    function post(op,data) {
      if (!isOpen) return;
      if (waiting) waiting.push([op,data]);
      else page.post(op,data);
    }
    function close() {
      if (!isOpen) return;
      isOpen = false;
      page.close();
    }
    function end() {
      if (!isOpen) return;
      close();
      onClose?.();
    }
    const picture = () => new Promise(resolve => {
      asked.push(resolve);
      post('picture');
    });
    const pictured = keepPlace(place,{
      aside,gone:end,
      place(place) {
        if (waiting && !place.box) return;
        if (waiting) start();
        post('place',{...place,zoom:zoom()});
      },
      capture:async () => pictured(await picture())
    });
    const command = op => () => post(op);
    return {
      id:page.id,close,
      go:url => post('go',{url}),
      back:command('back'),forward:command('forward'),reload:command('reload'),stop:command('stop'),
      /** The keys go to the page, or back to the app. */
      focus:command('focus'),leave:command('leave'),
      /** Sends a message to the script in the page. */
      tell:message => post('tell',{message}),
      /** Resolves with the address of a picture of the page, or with an empty text. */
      picture
    };
  }
});
