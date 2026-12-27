// The list of visits or bookmarks in a tab of the browser, with a search. It takes the place of the page. Visits stand by days.
const PART = 100;
const NEAR = 600; // px before the end, where the next part comes
const DATE = new Intl.DateTimeFormat('en',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const TIME = new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit'});

function nameOfDay(time) {
  const today = new Date(),yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const day = new Date(time).toDateString(),date = DATE.format(time);
  return day === today.toDateString() ? 'Today · ' + date : day === yesterday.toDateString() ? 'Yesterday · ' + date : date;
}

/**
 * root: the tab of the browser. visit(url) opens a page in this tab, openNew(url) in a new one. repaint(): the list came
 * or went. leave(): the user closed it, and the page wants the focus. A kind is 'history' or 'bookmarks'.
 * Returns {isOpen(), title(), open(kind), toggle(kind), dismiss(), close(), refresh()}. dismiss(): the user closes the list.
 * refresh(): the bookmarks changed.
 */
module.exports = function createHistoryView({root,history,bookmarks,kit,readableUrl,visit,openNew,repaint,leave}) {
  const {esc,icon,textIcon,menu} = kit;
  const kinds = {
    history:{title:'Browsing history',subject:'The history',search:'Search history',label:'Search the browsing history',place:'history',sign:'browser',
      none:'No visited page matches.',empty:'No visited pages yet.',list:history.list,remove:({id}) => history.removeVisit(id)},
    bookmarks:{title:'Bookmarks',subject:'The list of bookmarks',search:'Search bookmarks',label:'Search the bookmarks',place:'bookmarks',sign:'star',
      none:'No bookmark matches.',empty:'No bookmarks yet. Ctrl+D saves the open page.',list:bookmarks?.list,remove:({url}) => bookmarks.remove(url)}
  };
  const box = document.createElement('div');
  box.className = 'visits';
  box.hidden = true;
  box.innerHTML = `<div class="visits-head"><input class="pop-filter" autocomplete="off" spellcheck="false">
      <button class="minibtn" data-do="clear">Clear all…</button></div>
    <div class="visits-list" tabindex="-1"></div>`;
  const field = box.querySelector('input'),clear = box.querySelector('[data-do=clear]'),list = box.querySelector('.visits-list');
  // visits: the shown rows, also bookmarks. number: of the last question. isWhole: no older rows are left.
  let kind = kinds.history,visits = new Map(),last,number = 0,isLoading = false,isWhole = false,isRemoving = false;

  function rowHtml({id,time,url,title}) {
    const address = esc(readableUrl(url)),name = esc(title) || address;
    return `<li data-visit="${id}"><button class="visit" title="${address}">${time ? `<time>${TIME.format(time)}</time>` : ''}${icon(kind.sign)}
    <span class="name">${name}</span>${title ? `<span class="desc">${address}</span>` : ''}</button>
    <button class="visit-remove" title="Remove from ${kind.place}" aria-label="Remove ${name} from ${kind.place}">${textIcon('close')}</button></li>`;
  }
  function add(part) {
    for (const visit of part) {
      const day = visit.time ? new Date(visit.time).toDateString() : '';
      let section = list.lastElementChild;
      if (section?.dataset.day !== day) {
        section = document.createElement('section');
        section.dataset.day = day;
        section.innerHTML = (day && `<h3>${esc(nameOfDay(visit.time))}</h3>`) + '<ul></ul>';
        list.append(section);
      }
      section.lastElementChild.insertAdjacentHTML('beforeend',rowHtml(visit));
      visits.set(String(visit.id),visit);
    }
  }
  function say(text, action = '') {
    list.innerHTML = `<p role="status">${esc(text)}</p>${action}`;
  }
  const sayEmpty = () => say(field.value.trim() ? kind.none : kind.empty);

  /** isNew: from the first row. keeps: the list stays at its place. */
  async function load(isNew, keeps) {
    if (!isNew && (isLoading || isWhole)) return;
    const own = ++number;
    isLoading = true;
    try {
      const limit = keeps ? Math.max(PART,visits.size) : PART,top = keeps ? list.scrollTop : 0;
      const part = await kind.list({search:field.value,after:isNew ? undefined : last,limit});
      if (own !== number) return;
      if (isNew) {
        visits = new Map();
        if (list.contains(document.activeElement)) list.focus({preventScroll:true});
        list.replaceChildren();
      }
      add(part);
      if (isNew) list.scrollTop = top;
      last = part.at(-1) ?? last;
      isWhole = part.length < limit;
      if (!visits.size) sayEmpty();
      clear.disabled = !visits.size && !field.value.trim();
    } catch (error) {
      if (own !== number) return;
      isWhole = true;
      visits = new Map();
      say(kind.subject + ' did not open: ' + error.message,'<button class="minibtn" data-do="again">Try again</button>');
    } finally {
      if (own === number) isLoading = false;
    }
  }
  function loadNear() {
    if (list.scrollTop + list.clientHeight > list.scrollHeight - NEAR) load();
  }
  /** Runs a change of the list. Returns whether it worked. */
  async function change(run) {
    try {
      await run();
      return true;
    } catch (error) {
      kit.toast(kind.subject + ' did not change: ' + error.message);
      return false;
    }
  }
  async function remove(row) {
    const {visit:id} = row.dataset;
    if (!visits.has(id)) return;
    isRemoving = true;
    const isDone = await change(() => kind.remove(visits.get(id)));
    isRemoving = false;
    if (!isDone || !row.isConnected) return;
    visits.delete(id);
    // The next visit takes the focus.
    const buttons = [...list.querySelectorAll('.visit-remove')],place = buttons.indexOf(row.querySelector('.visit-remove'));
    const next = buttons[place + 1] ?? buttons[place - 1] ?? field,section = row.closest('section');
    row.remove();
    if (!section.querySelector('li')) section.remove();
    next.focus({preventScroll:true});
    if (visits.size) loadNear();
    else load(true);
  }
  const askToClear = () => menu({anchor:clear,align:'right',items:[{head:'Remove all visits of all chats?'},{name:'Clear all'}],onPick:async () => {
    if (!await change(history.clear)) return;
    field.value = '';
    await load(true);
    field.focus();
  }});

  field.oninput = () => load(true);
  list.onscroll = loadNear;
  box.onclick = ({target,ctrlKey,metaKey}) => {
    const row = target.closest('[data-visit]'),action = target.closest('[data-do]')?.dataset.do;
    if (action === 'clear') askToClear();
    else if (action === 'again') load(true);
    else if (row && target.closest('.visit-remove')) remove(row);
    else if (row && target.closest('.visit')) (ctrlKey || metaKey ? openNew : visit)(visits.get(row.dataset.visit).url);
  };
  // The middle button scrolls by itself without this.
  list.onmousedown = event => {if (event.button === 1) event.preventDefault()};
  list.onauxclick = ({target,button}) => {
    const row = target.closest('.visit')?.closest('[data-visit]');
    if (row && button === 1) openNew(visits.get(row.dataset.visit).url);
  };
  const isOpen = () => !box.hidden;
  function open(name = 'history') {
    if (isOpen() && kind === kinds[name]) return;
    kind = kinds[name];
    field.placeholder = kind.search;
    field.setAttribute('aria-label',kind.label);
    clear.hidden = kind !== kinds.history;
    list.replaceChildren();
    visits = new Map();
    box.hidden = false;
    root.classList.add('with-visits');
    repaint();
    field.value = '';
    load(true);
    field.focus({preventScroll:true});
  }
  function close() {
    if (!isOpen()) return;
    box.hidden = true;
    root.classList.remove('with-visits');
    repaint();
  }
  function dismiss() {
    close();
    leave();
  }
  root.append(box);
  return {
    isOpen,open,close,dismiss,
    title:() => kind.title,
    toggle:name => isOpen() && kind === kinds[name] ? dismiss() : open(name),
    refresh() {
      if (isOpen() && kind === kinds.bookmarks && !isRemoving) load(true,true);
    }
  };
};
