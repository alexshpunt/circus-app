// Search in one tab of the side panel. The bar stands over the view, which makes room for it.
const {cross} = require('cross'),{arrow,panel:magnifier} = require('find-icons');
const {anyOf,fits,phrase,wordsOf} = require('find-text'),{partsOf} = require('panel-find/parts');
const AGAIN = 300; // ms after a change of the view

/** place(key, height, bar): the view of this tab gives that much room, and the bar goes there. leave(key): the focus goes back to the view. */
module.exports = function createBar({layer,viewOf,nameOf,place,leave,searchAll}) {
  const bar = Object.assign(document.createElement('div'),{className:'panel-find',hidden:true});
  bar.setAttribute('role','search');
  bar.innerHTML = `<div class="find-field">${magnifier}<input type="text" spellcheck="false"><span class="count" role="status"></span>
    <button class="icon-button older" title="Previous (Shift+Enter)" aria-label="Previous">${arrow('up')}</button><button class="icon-button newer" title="Next (Enter)" aria-label="Next">${arrow('down')}</button>
    <button class="icon-button shut" title="Close (Esc)" aria-label="Close">${cross}</button></div>
    <div class="find-note" hidden><span></span><button data-panel title="Search all tabs of this panel">Search this panel</button></div>`;
  layer.append(bar);
  const $ = selector => bar.querySelector(selector),query = $('input'),count = $('.count'),note = $('.find-note');
  const hint = () => $('[data-panel]').title = require('shortcuts').title('findAll','Search all tabs of this panel');
  hint();
  require('shortcuts').watch(hint);
  let key,parts = [],counts = [],now = 0,run = 0,last = '',waits;
  const total = () => counts.reduce((sum, own) => sum+own,0);

  const fit = () => {if (key) place(key,bar.offsetHeight,bar)};
  function draw() {
    const text = query.value.trim(),all = total();
    count.textContent = !text ? '' : all ? `${now+1} of ${all}` : 'None';
    for (const name of ['.older','.newer']) $(name).disabled = all < 2;
    note.firstElementChild.textContent = `Nothing found in ${nameOf(key)}.`;
    note.hidden = !text || all > 0;
    fit();
  }
  function show(stays) {
    let index = now;
    const own = counts.findIndex(count => index < count || (index -= count,false));
    parts.forEach((part, at) => {if (at !== own) part.rest?.()});
    if (own >= 0) parts[own].show(index,stays);
  }
  const lookFor = pattern => Promise.all(parts.map(part => part.look(pattern)));
  const clear = () => {for (const part of parts) part.clear()};
  // The words can stand apart. Then the first place is in the first line that has all of them.
  async function startOf(pattern, words) {
    const lines = (await Promise.all(parts.map(part => part.read()))).flat(),line = lines.findIndex(text => fits(text,words));
    return line < 0 ? 0 : lines.slice(0,line).reduce((sum, text) => sum+[...text.matchAll(pattern)].length,0);
  }
  /** isAgain: the view changed, and the user stays at the place. A view that has just opened can get its text late. */
  async function look(isAgain) {
    const stays = isAgain && total() > 0,own = ++run,text = query.value.trim(),words = wordsOf(text),before = now;
    if (!stays) clear();
    parts = partsOf(viewOf(key));
    let next = text ? await lookFor(phrase(text)) : [],start = 0;
    if (own !== run) return;
    if (words.length > 1 && !next.some(Boolean)) {
      next = await lookFor(anyOf(words));
      start = await startOf(anyOf(words),words);
      if (own !== run) return;
    }
    last = text || last;
    counts = next;
    now = Math.max(0,Math.min(stays ? before : start,total()-1));
    draw();
    if (total()) show(stays);
  }
  function step(by) {
    const all = total();
    if (!all) return;
    now = (now+by+all)%all;
    draw();
    show();
  }
  const changes = new MutationObserver(() => {
    clearTimeout(waits);
    waits = setTimeout(() => {if (key && query.value.trim()) look(true)},AGAIN);
  });
  function open(next, text) {
    const chosen = String(getSelection()).trim();
    if (key !== next) hide();
    key = next;
    bar.hidden = false;
    query.ariaLabel = query.placeholder = `Find in ${nameOf(key)}…`;
    query.value = text ?? (chosen && !chosen.includes('\n') ? chosen : query.value || last);
    fit();
    look();
    changes.observe(viewOf(key),{childList:true,characterData:true,subtree:true});
    query.focus();
    query.select();
  }
  function hide() {
    if (!key) return;
    run++;
    clearTimeout(waits);
    changes.disconnect();
    clear();
    place(key,0);
    parts = counts = [];
    key = undefined;
    bar.hidden = true;
  }
  function shut() {
    const from = key;
    hide();
    leave(from);
  }
  query.oninput = () => look();
  $('.older').onclick = () => step(-1);
  $('.newer').onclick = () => step(1);
  $('.shut').onclick = shut;
  $('[data-panel]').onclick = () => searchAll(query.value.trim());
  bar.addEventListener('keydown',event => {
    const id = require('shortcuts').command(event);
    if (event.key === 'Escape') shut();
    else if (id === 'nextResult' || id === 'previousResult') step(id === 'previousResult' ? -1 : 1);
    else if (event.key === 'Enter' && event.target === query) step(event.shiftKey ? -1 : 1);
    else return;
    event.preventDefault();
    event.stopPropagation();
  });
  new ResizeObserver(fit).observe(bar);
  return {open,hide,key:() => key};
};
