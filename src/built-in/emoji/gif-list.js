// The GIFs of the service in two columns. More of them come when the user gets near the end.
const service = require('./gifs');
const samples = require('./samples');
const COLUMNS = 2,TYPING_MS = 350,NEAR_END = 300;
const KEY_PAGE = 'https://docs.klipy.com/getting-started';

const samplePage = async ({words}) => ({hasMore:false,
  items:samples.map(one => ({...one,preview:one.url})).filter(({title}) => title.toLowerCase().includes(words.toLowerCase()))});

/** choose(file): the GIF that the user pressed. */
module.exports = function createGifList({circus,choose}) {
  const {esc} = circus.kit,isSample = circus.isSample || circus.chat.isDemo;
  const element = Object.assign(document.createElement('div'),{className:'gif-list'});
  // The words that show, and what still loads for them. An older search must not draw over a newer one.
  let words,number,hasMore,loading,columns,typing;

  const keyOf = () => isSample ? 'sample' : service.key();
  const page = isSample ? samplePage : service.page;

  function say(text, again) {
    const note = Object.assign(document.createElement('p'),{className:'emoji-note',textContent:text});
    note.setAttribute('role','status');
    if (again) {
      const button = Object.assign(document.createElement('button'),{type:'button',className:'minibtn',textContent:'Try again',onclick:again});
      note.append(button);
    }
    return note;
  }
  function askForKey(problem = '') {
    element.innerHTML = `<form class="gif-key"><p>GIFs come from KLIPY. It needs a free key of your own.
      <a href="${KEY_PAGE}" target="_blank" rel="noopener noreferrer">Get a key</a></p>
      <label>Key<input type="password" autocomplete="off" spellcheck="false" required></label>
      <p class="settings-error" role="alert">${esc(problem)}</p>
      <div><small>The key stays on this computer.</small><button class="mainbtn">Save</button></div></form>`;
    element.firstChild.onsubmit = event => {
      event.preventDefault();
      service.setKey(element.querySelector('input').value.trim());
      start(words);
    };
  }
  function add(items) {
    for (const {title,width,height,preview,url} of items) {
      const button = Object.assign(document.createElement('button'),{type:'button',title,className:'gif-tile'});
      button.setAttribute('aria-label',title);
      button.style.aspectRatio = `${width} / ${height}`;
      button.append(Object.assign(document.createElement('img'),{src:preview,alt:'',loading:'lazy',draggable:false}));
      button.onclick = () => take(button,{title,url});
      const column = columns.reduce((low,one) => one.high < low.high ? one : low);
      column.high += height / width;
      column.box.append(button);
    }
  }
  async function take(button, gif) {
    if (element.querySelector('[aria-busy=true]')) return;
    button.setAttribute('aria-busy','true');
    try {
      const file = await service.load(gif);
      if (button.isConnected) choose(file);
    } catch (error) {
      circus.kit.toast(error.message);
    } finally {
      button.removeAttribute('aria-busy');
    }
  }
  async function loadPage() {
    const own = loading = new AbortController(),end = say(number ? 'Loading more…' : 'Loading GIFs…');
    element.append(end);
    try {
      const found = await page({key:keyOf(),words,number:number + 1,signal:own.signal});
      if (loading !== own) return;
      loading = undefined;
      end.remove();
      number++;
      hasMore = found.hasMore;
      add(found.items);
      if (!found.items.length && number === 1) element.append(say(`No GIFs for “${words}”`));
      else loadNear();
    } catch (error) {
      if (loading !== own) return;
      loading = undefined;
      if (error instanceof service.WrongKey) return askForKey(error.message);
      end.replaceWith(say(error.message,event => {
        event.target.parentElement.remove();
        loadPage();
      }));
      // The user decides when the next try comes.
      hasMore = false;
    }
  }
  function loadNear() {
    if (hasMore && !loading && element.isConnected && element.scrollHeight - element.scrollTop - element.clientHeight < NEAR_END) loadPage();
  }
  function start(text) {
    stop();
    words = text;
    number = 0;
    if (!keyOf()) return askForKey();
    columns = Array.from({length:COLUMNS},() => ({high:0,box:Object.assign(document.createElement('div'),{className:'gif-column'})}));
    element.replaceChildren(Object.assign(document.createElement('div'),{className:'gif-columns'}));
    element.firstChild.append(...columns.map(({box}) => box));
    element.scrollTop = 0;
    loadPage();
  }
  function stop() {
    clearTimeout(typing);
    loading?.abort();
    loading = undefined;
  }
  element.addEventListener('scroll',loadNear);
  return {
    element,search:'Search KLIPY…',stop,
    show(text, isTyping) {
      const next = text.trim();
      clearTimeout(typing);
      if (!isTyping) return start(next);
      // The question for a key stays while the user types.
      if (next !== words && keyOf()) typing = setTimeout(() => start(next),TYPING_MS);
    },
    /** The tile that an arrow key goes to: down and up in its column, left and right in the other one. */
    next(tile, key) {
      const box = tile.parentElement,at = [...box.children].indexOf(tile);
      if (key === 'ArrowDown') return box.children[at + 1];
      if (key === 'ArrowUp') return box.children[at - 1];
      const other = key === 'ArrowRight' ? box.nextElementSibling : box.previousElementSibling;
      return other && (other.children[at] ?? other.lastElementChild);
    }
  };
};
