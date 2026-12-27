// The list of visits in a tab of the browser: by days, with a search. It takes the place of the page.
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
 * or went. leave(): the user closed it, and the page wants the focus. Returns {isOpen(), open(), close(), toggle()}.
 */
module.exports = function createHistoryView({root,history,kit,readableUrl,visit,openNew,repaint,leave}) {
  const {esc,icon,textIcon,menu} = kit;
  const box = document.createElement('div');
  box.className = 'visits';
  box.hidden = true;
  box.innerHTML = `<div class="visits-head"><input class="pop-filter" aria-label="Search the browsing history" placeholder="Search history" autocomplete="off" spellcheck="false">
      <button class="minibtn" data-do="clear">Clear all…</button></div>
    <div class="visits-list" tabindex="-1"></div>`;
  const field = box.querySelector('input'),clear = box.querySelector('[data-do=clear]'),list = box.querySelector('.visits-list');
  // number: of the last question. isWhole: no older visits are left.
  let visits = new Map(),last,number = 0,isLoading = false,isWhole = false;

  const rowHtml = ({id,time,url,title}) => `<li data-visit="${id}"><button class="visit" title="${esc(readableUrl(url))}"><time>${TIME.format(time)}</time>${icon('browser')}
    <span class="name">${esc(title || readableUrl(url))}</span>${title ? `<span class="desc">${esc(readableUrl(url))}</span>` : ''}</button>
    <button class="visit-remove" title="Remove from history" aria-label="Remove ${esc(title || readableUrl(url))} from history">${textIcon('close')}</button></li>`;
  function add(part) {
    for (const visit of part) {
      const day = new Date(visit.time).toDateString();
      let section = list.lastElementChild;
      if (section?.dataset.day !== day) {
        section = document.createElement('section');
        section.dataset.day = day;
        section.innerHTML = `<h3>${esc(nameOfDay(visit.time))}</h3><ul></ul>`;
        list.append(section);
      }
      section.lastElementChild.insertAdjacentHTML('beforeend',rowHtml(visit));
      visits.set(String(visit.id),visit);
    }
  }
  function say(text, action = '') {
    list.innerHTML = `<p role="status">${esc(text)}</p>${action}`;
  }
  const sayEmpty = () => say(field.value.trim() ? 'No visited page matches.' : 'No visited pages yet.');

  async function load(isNew) {
    if (!isNew && (isLoading || isWhole)) return;
    const own = ++number;
    isLoading = true;
    try {
      const part = await history.list({search:field.value,after:isNew ? undefined : last,limit:PART});
      if (own !== number) return;
      if (isNew) {
        visits = new Map();
        list.replaceChildren();
        list.scrollTop = 0;
      }
      add(part);
      last = part.at(-1) ?? last;
      isWhole = part.length < PART;
      if (!visits.size) sayEmpty();
      clear.disabled = !visits.size && !field.value.trim();
    } catch (error) {
      if (own !== number) return;
      isWhole = true;
      visits = new Map();
      say('The history did not open: ' + error.message,'<button class="minibtn" data-do="again">Try again</button>');
    } finally {
      if (own === number) isLoading = false;
    }
  }
  function loadNear() {
    if (list.scrollTop + list.clientHeight > list.scrollHeight - NEAR) load();
  }
  /** Runs a change of the history. Returns whether it worked. */
  async function change(run) {
    try {
      await run();
      return true;
    } catch (error) {
      kit.toast('The history did not change: ' + error.message);
      return false;
    }
  }
  async function remove(row) {
    const {visit:id} = row.dataset;
    if (!visits.has(id) || !await change(() => history.removeVisit(Number(id))) || !row.isConnected) return;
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
  function show(on) {
    if (on === isOpen()) return;
    box.hidden = !on;
    root.classList.toggle('with-visits',on);
    repaint();
    if (!on) return;
    field.value = '';
    load(true);
    field.focus({preventScroll:true});
  }
  root.append(box);
  return {
    isOpen,
    open:() => show(true),
    close:() => show(false),
    toggle() {
      if (!isOpen()) return show(true);
      show(false);
      leave();
    }
  };
};
