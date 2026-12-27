// The address field with the visited pages that fit the typed text. The first row is always what Enter does.
const NOTHING = {pages:[],completed:null};

/**
 * field: the input, in an element of its own that the list stands under. history: suggest(text) and remove(url).
 * urlOf, searchUrl, shownUrl, readableUrl: how the browser reads and shows an address. visit(url), openNew(url).
 */
module.exports = function createAddressField({field,history,kit,urlOf,searchUrl,shownUrl,readableUrl,visit,openNew}) {
  const {menu:openMenu,icon,esc} = kit,box = field.parentElement;
  const list = document.createElement('div');
  list.id = 'suggestions-' + crypto.randomUUID();
  list.className = 'pop-list';
  list.setAttribute('role','listbox');
  list.setAttribute('aria-label','Suggestions');
  for (const [name,value] of [['role','combobox'],['aria-autocomplete','both'],['aria-expanded','false'],['aria-controls',list.id]]) field.setAttribute(name,value);
  // text: what the user typed. answer: the last one of the history. asked: the number of the last question.
  let popup,text = '',answer = NOTHING,rows = [],at = 0,mayComplete = false,asked = 0,asking = false;

  const isOpen = () => !!popup?.isOpen();
  const signOf = page => icon(page?.isSaved ? 'star' : 'browser');
  function rowsOf() {
    const {pages,completed} = answer,url = urlOf(text),search = {url:searchUrl(text),name:text.trim(),note:'Search the web',icon:icon('find'),fill:text};
    const isSearch = !completed && url === search.url;
    const first = completed ? {url:completed.url,name:completed.text,fill:completed.text} : {url,name:text.trim(),fill:text};
    const known = pages.find(page => page.url === first.url);
    return [
      isSearch ? search : {...first,note:known?.title ?? '',icon:signOf(known),page:known},
      ...pages.filter(page => page !== known).map(page => ({url:page.url,name:page.title || readableUrl(page.url),note:page.title && readableUrl(page.url),icon:signOf(page),fill:shownUrl(page.url),page})),
      ...isSearch ? [] : [search]
    ];
  }
  function draw() {
    const {url} = rows[at] ?? {};
    rows = rowsOf();
    if (at) {
      at = Math.max(0,rows.findIndex(row => row.url === url));
      // The selected page does not fit any more. The field must say what Enter opens.
      if (!at) field.value = text;
    }
    list.innerHTML = rows.map(({name,note,icon:sign},index) => `<div class="pop-row${index === at ? ' sel' : ''}" role="option" id="${list.id}-${index}" aria-selected="${index === at}" data-row="${index}">${sign}
      <div class="main"><span class="name">${esc(name)}</span>${note ? `<span class="desc">${esc(note)}</span>` : ''}</div></div>`).join('');
    field.setAttribute('aria-activedescendant',`${list.id}-${at}`);
    popup.place();
  }
  function select(index) {
    at = (index + rows.length) % rows.length;
    for (const [place,row] of [...list.children].entries()) {
      row.classList.toggle('sel',place === at);
      row.setAttribute('aria-selected',String(place === at));
    }
    list.children[at].scrollIntoView({block:'nearest'});
    field.setAttribute('aria-activedescendant',`${list.id}-${at}`);
    field.value = rows[at].fill;
  }
  // The added part is selected, so that the next letter or Backspace replaces it.
  function complete() {
    const full = answer.completed?.text;
    if (!mayComplete || at || field.value !== text || !full || field.selectionStart !== text.length) return;
    field.value = full;
    field.setSelectionRange(text.length,full.length);
  }
  async function ask() {
    asked++;
    if (asking) return;
    asking = true;
    let number,next;
    do {
      number = asked;
      // Without its history the field still opens addresses.
      next = await history.suggest(text).catch(error => {
        console.error('The browsing history does not answer:',error);
        return NOTHING;
      });
    } while (number !== asked);
    asking = false;
    if (!isOpen()) return;
    // After Backspace the text stays as it is.
    answer = mayComplete ? next : {...next,completed:null};
    draw();
    complete();
  }
  function open() {
    popup = openMenu({anchor:box,onClose() {
      field.setAttribute('aria-expanded','false');
      field.removeAttribute('aria-activedescendant');
    },view:{
      className:'address-list',key,
      // A short field in a narrow panel gets a list of almost the width of the panel.
      width:Math.max(box.offsetWidth,Math.min(420,field.closest('.browser').offsetWidth - 16)),
      mount:element => element.replaceChildren(list),
      // The field keeps the focus.
      focus() {}
    }});
    field.setAttribute('aria-expanded','true');
  }
  function suggest(event) {
    text = field.value;
    at = 0;
    if (!text.trim()) return close();
    mayComplete = event?.inputType === 'insertText' && !event.isComposing;
    // The last completion often fits the next letter too. Then nothing flickers.
    const {completed} = answer,fits = mayComplete && completed?.text.toLowerCase().startsWith(text.toLowerCase());
    answer = {pages:answer.pages,completed:fits ? {...completed,text:text + completed.text.slice(text.length)} : null};
    if (!isOpen()) {
      answer = NOTHING;
      open();
    }
    draw();
    complete();
    ask();
  }
  const close = () => popup?.close();
  function go({url}, inNew) {
    close();
    if (!inNew) return visit(url);
    field.blur();
    openNew(url);
  }
  // A bookmark stays. Only its visits go.
  async function forget(page) {
    answer = {pages:answer.pages.filter(other => other !== page || page.isSaved),completed:null};
    mayComplete = false;
    const next = Math.min(at,rowsOf().length - 1);
    draw();
    select(next);
    try { await history.remove(page.isSaved ? page.page : page.url); } catch (error) { kit.toast('The page was not removed: ' + error.message); }
    if (isOpen()) ask();
  }
  /** Returns whether the list used the key. */
  function key(event) {
    if (event.target !== field || event.isComposing) return false;
    const {key:name,shiftKey:shift,altKey:alt,ctrlKey:ctrl} = event;
    if (ctrl) return false;
    if (name === 'ArrowDown' || name === 'Tab' && !shift) select(at + 1);
    else if (name === 'ArrowUp' || name === 'Tab') select(at - 1);
    else if (name === 'Enter') go(rows[at],alt);
    else if (name === 'Delete' && shift && rows[at].page) forget(rows[at].page);
    else if (name === 'Escape') {
      close();
      field.value = text;
    } else return false;
    return true;
  }
  field.addEventListener('input',suggest);
  field.addEventListener('blur',close);
  field.addEventListener('keydown',event => {if (event.key === 'ArrowDown' && !event.isComposing && !isOpen()) suggest()});
  const rowOf = ({target}) => rows[target.closest('[data-row]')?.dataset.row];
  list.onmousedown = event => event.preventDefault();
  list.onclick = event => {
    const row = rowOf(event);
    if (row) go(row,event.ctrlKey || event.metaKey);
  };
  list.onauxclick = event => {
    const row = rowOf(event);
    if (row && event.button === 1) go(row,true);
  };
};
