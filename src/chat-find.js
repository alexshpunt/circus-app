// Search in the open chat. The bar opens under the header, and the conversation makes room for it. A long conversation
// loads its older parts later, so the agent host counts the places there, and they load when the user goes to them.
const icon = require('action-icons'),{cross} = require('cross'),{anyOf,phrase} = require('find-text');
const {arrow,sliders} = require('find-icons');
const css = require('find-field')+`
#chatFind:not([hidden]) {grid-area:2/1;align-self:start;position:relative;z-index:3;padding:var(--edge-gap);border-bottom:1px solid var(--rule);background:var(--bg)}
#main.finding #chat {margin-top:var(--find-height)}
#chatFind .find-settings {top:calc(100% - 4px);right:var(--edge-gap);width:min(320px,100% - 2*var(--edge-gap))}
#main:is(.expanded,.split.compact-pane) #chatFind {display:none}
::highlight(found) {background:#ffe39a;color:#393530}
::highlight(found-now) {background:#ff9d3c;color:#2b2118}
`;
// Text in these stays in the line of the text around it.
const INLINE = ':not(a,abbr,b,bdi,code,del,em,i,kbd,mark,s,small,span,strong,sub,sup,u)';
const withoutSpaces = text => text.replace(/\s+/g,'').toLowerCase();
// How long a page that opens can take, and how often it is asked.
const OPENING = 20_000,ASK_AGAIN = 100,HOST_DELAY = 200;

/**
 * history: the real conversation, see real/chat.js, or nothing for a sample. searchAll(text) searches all chats.
 * restore() brings the chat back from the archive.
 */
module.exports = ({main,area,button,restoreButton,turns,history,showChat,focusDraft,toast,searchAll,restore}) => {
  document.head.append(Object.assign(document.createElement('style'),{textContent:css}));
  button.innerHTML = icon('find');
  area.insertAdjacentHTML('afterend',`<div id="chatFind" role="search" hidden><div class="find-field">
    <input type="text" placeholder="Find in this chat…" aria-label="Find in this chat" spellcheck="false"><span class="count" role="status"></span>
    <button class="icon-button older" title="Older (Enter)" aria-label="Older">${arrow('up')}</button><button class="icon-button newer" title="Newer (Shift+Enter)" aria-label="Newer">${arrow('down')}</button>
    <button class="icon-button find-options" title="What to search" aria-label="What to search" aria-expanded="false">${sliders}</button>
    <button class="icon-button shut" title="Close (Esc)" aria-label="Close">${cross}</button></div><div class="find-note" hidden></div>
    <div class="find-settings" role="group" aria-label="What to search" hidden><h2>Look in</h2>
    <label title="What you and the agent wrote"><input type="checkbox" data-part="messages" checked><span>Messages<small>What you and the agent wrote</small></span></label>
    <label title="Commands, files and output of the agent"><input type="checkbox" data-part="steps"><span>Steps<small>Commands, files and output of the agent</small></span></label></div></div>`);
  const bar = document.getElementById('chatFind'),$ = selector => bar.querySelector(selector);
  const query = $('input'),count = $('.count'),note = $('.find-note'),options = $('.find-options'),settings = $('.find-settings');
  const wanted = {messages:true,steps:false};
  // older: the places in the part that is not loaded, or nothing until the host told them.
  let ranges = [],now = -1,older = 0,problem = '',from = 0,last = '',height = 0,firstRow;
  // Each search and each jump ends the work of the one before.
  let run = 0,walking = false;

  const hasOlder = () => !!history?.conversation.before;
  const rowOf = turn => [...area.children].find(row => row.turn === turn);
  // A message of another agent is a message, also between the steps. Its row repeats the start of the text.
  const isWanted = (parent, part) => parent.closest('.hc') ? part === 'messages' && parent.closest('.hc-body')
    : part === 'steps' ? parent.closest('.work-list')
    : parent.closest('.bubble,.reply') && !parent.closest('.work-group,.work-part');

  // A place can begin in one element and end in another, such as a bold word. So the texts of a block are one text.
  function find(pattern, part, home = area) {
    const found = [],walk = document.createTreeWalker(home,NodeFilter.SHOW_TEXT);
    let block,nodes = [];
    const at = index => {
      const own = nodes.findLast(({start}) => start <= index);
      return [own.node,index-own.start];
    };
    function search() {
      const text = nodes.map(({node}) => node.data).join('');
      for (const {0:hit,index} of text.matchAll(pattern)) {
        if (!hit) continue;
        const range = document.createRange(),[end,offset] = at(index+hit.length-1);
        range.setStart(...at(index));
        range.setEnd(end,offset+1);
        found.push(range);
      }
      nodes = [];
    }
    for (let node; (node = walk.nextNode());) {
      const parent = node.parentElement;
      if (!node.data || parent.closest('button,time,style,script') || !isWanted(parent,part)) continue;
      const own = parent.closest(INLINE);
      if (own !== block) search();
      block = own;
      const previous = nodes.at(-1);
      nodes.push({node,start:previous ? previous.start+previous.node.data.length : 0});
    }
    search();
    return found;
  }
  function paint() {
    CSS.highlights.set('found',new Highlight(...ranges));
    const current = new Highlight(...ranges[now] ? [ranges[now]] : []);
    current.priority = 1;
    CSS.highlights.set('found-now',current);
  }
  function clear() {
    ranges = [];
    now = -1;
    paint();
  }
  function scrollTo(place) {
    const at = place.getBoundingClientRect(),box = area.getBoundingClientRect();
    const end = box.bottom-(parseFloat(getComputedStyle(area).scrollPaddingBottom) || 0);
    area.follow = false;
    // Nothing moves when the place is in the view already.
    if (at.top > box.top+16 && at.bottom < end-16) return;
    area.scrollTop += at.top-(box.top+end)/2;
  }
  function show() {
    paint();
    if (!ranges[now]) return;
    for (let node = ranges[now].startContainer.parentElement; node; node = node.parentElement) if (node.localName === 'details') node.open = true;
    requestAnimationFrame(() => {if (ranges[now]) scrollTo(ranges[now])});
  }
  const isKnown = () => older !== undefined;
  function drawCount() {
    const text = query.value.trim(),known = older ?? 0,all = ranges.length+known,isNone = !!text && !all && (isKnown() || !!problem) && !walking;
    count.textContent = !text ? '' : walking || !ranges.length && !isKnown() && !problem ? 'Searching…'
      : ranges.length ? known+now+1+' of '+all+(isKnown() ? '' : '+') : all ? all+' older' : 'None';
    count.title = problem && 'The older part of the chat is not counted: '+problem;
    for (const name of ['.older','.newer']) $(name).disabled = all < 2 && isKnown();
    if (isNone && note.hidden) offer(text);
    note.hidden = !isNone;
    fit();
  }
  async function offer(text) {
    const own = run;
    const draw = steps => {
      note.innerHTML = '<span>Nothing found in '+(problem ? 'the loaded part' : 'this chat')+'.</span>'+(steps ? '<button data-steps>Search the steps ('+steps+')</button>' : '')+'<button data-all>Search all chats</button>';
    };
    const loaded = wanted.steps ? 0 : find(phrase(text),'steps').length;
    draw(loaded);
    if (wanted.steps || !hasOlder()) return;
    const more = await history.countOlder(text,{messages:false,steps:true}).catch(() => 0);
    if (own === run) draw(loaded+more);
  }
  function collect() {
    const text = query.value.trim();
    ranges = text ? ['messages','steps'].filter(part => wanted[part]).flatMap(part => find(phrase(text),part)) : [];
    ranges.sort((a,b) => a.compareBoundaryPoints(Range.START_TO_START,b));
    firstRow = area.firstElementChild?.turn;
  }
  async function countOlder(own) {
    const text = query.value.trim();
    problem = '';
    older = text && hasOlder() ? undefined : 0;
    drawCount();
    if (isKnown()) return;
    await new Promise(resolve => setTimeout(resolve,HOST_DELAY));
    if (own !== run) return;
    const places = await history.countOlder(text,{...wanted}).catch(error => {problem = error.message});
    if (own !== run) return;
    older = places;
    drawCount();
  }
  // A new text or another choice. It starts at the newest place in the view or above it.
  async function look() {
    const own = ++run;
    walking = false;
    note.hidden = true;
    last = query.value.trim() || last;
    collect();
    // A closed step has no box of its own.
    const top = area.getBoundingClientRect().top;
    now = ranges.findLastIndex(range => range.getBoundingClientRect().top-top+area.scrollTop < from+area.clientHeight);
    if (now < 0 && ranges.length) now = 0;
    show();
    await countOlder(own);
    if (own === run && !ranges.length && older) await walkBack(own);
  }
  // The chat changed. The current place stays the same, also when an older part came in front of it.
  function lookAgain() {
    const isOlder = firstRow !== area.firstElementChild?.turn,fromEnd = ranges.length-now;
    collect();
    now = Math.max(ranges.length ? 0 : -1,Math.min(isOlder ? ranges.length-fromEnd : now,ranges.length-1));
    paint();
    drawCount();
    if (isOlder && !walking) countOlder(++run);
  }
  // Resolves when the next older part is in the page. It draws a moment after it came.
  async function loadPart(own) {
    if (!await history.loadOlder()) return false;
    for (const until = Date.now()+OPENING; own === run && Date.now() < until && !rowOf(history.conversation.turns[0]);) {
      await new Promise(resolve => setTimeout(resolve,20));
    }
    return own === run;
  }
  // Loads older parts until one has a place, and goes to it.
  async function walkBack(own) {
    const known = ranges.length;
    walking = true;
    drawCount();
    while (own === run && ranges.length === known && hasOlder() && await loadPart(own)) lookAgain();
    if (own !== run) return;
    walking = false;
    if (ranges.length > known) now = ranges.length-known-1;
    show();
    await countOlder(own);
  }
  // The conversation makes room for the bar and does not jump.
  function fit() {
    const next = bar.hidden ? 0 : bar.offsetHeight;
    if (next === height) return;
    main.style.setProperty('--find-height',next+'px');
    main.classList.toggle('finding',next > 0);
    area.scrollTop += next-height;
    height = next;
  }
  function step(by) {
    if (walking) return;
    const next = now+by,isWhole = isKnown() && !older;
    if (next < 0 && hasOlder() && !isWhole) return walkBack(++run);
    if (!ranges.length || next >= ranges.length && !isWhole) return;
    now = (next+ranges.length)%ranges.length;
    drawCount();
    show();
  }
  function showSettings(open) {
    settings.hidden = !open;
    options.setAttribute('aria-expanded',open);
    if (open) settings.querySelector('input').focus();
  }
  function open() {
    const chosen = String(getSelection()).trim();
    showChat();
    if (bar.hidden) {
      from = area.scrollTop;
      // The gradients of an icon have fixed names. A hidden copy would take the color from the icon in the header.
      $('.find-field').insertAdjacentHTML('afterbegin',icon('find'));
    }
    bar.hidden = false;
    button.setAttribute('aria-expanded',true);
    fit();
    query.value = chosen && !chosen.includes('\n') ? chosen : query.value || last;
    look();
    query.focus();
    query.select();
  }
  function hide() {
    if (bar.hidden) return;
    run++;
    walking = false;
    showSettings(false);
    bar.hidden = true;
    $('.find-field>svg').remove();
    button.setAttribute('aria-expanded',false);
    clear();
    fit();
  }
  function shut() {
    hide();
    focusDraft();
  }

  // A place that the search over all chats found. The chat can still open, and its message can be in an older part.
  async function turnOf(id, own) {
    for (const until = Date.now()+OPENING; own === run;) {
      const turn = history ? history.conversation.turnOf(id) : turns()[id];
      if (turn && rowOf(turn)) return turn;
      if (hasOlder()) {
        if (!await loadPart(own)) return;
      } else if (turns().length && !history || Date.now() > until) return;
      else await new Promise(resolve => setTimeout(resolve,ASK_AGAIN));
    }
  }
  // Whether the words around a place are in the quote.
  function isIn(quote, range) {
    const {startContainer:{data},startOffset} = range;
    return quote.includes(withoutSpaces(data.slice(Math.max(0,startOffset-10),startOffset+15)));
  }
  /** hit: {id, from, quote}, see the search of the host. For a sample id is the number of the turn. */
  async function reveal({id,from:who,quote}, words) {
    hide();
    showChat();
    const own = ++run,turn = await turnOf(id,own);
    // The chat itself tells that an older part did not come.
    if (own !== run || !turn && hasOlder()) return;
    if (!turn) return toast('This place is not in the chat any more.');
    const row = rowOf(turn),part = who === 'step' ? 'steps' : 'messages',text = withoutSpaces(quote);
    const isOwn = range => who === 'step' || !!range.startContainer.parentElement.closest('.bubble,.hc') === (who !== 'agent');
    const inRow = find(anyOf(words),part,row).filter(isOwn),place = inRow.find(range => isIn(text,range)) ?? inRow[0];
    ranges = find(anyOf(words),part);
    now = place ? ranges.findIndex(range => !range.compareBoundaryPoints(Range.START_TO_START,place)) : -1;
    last = words.join(' ');
    if (now >= 0) return show();
    // The chat shows only a part of a long output.
    paint();
    scrollTo(row);
  }

  button.onclick = () => bar.hidden ? open() : shut();
  restoreButton.onclick = () => {
    restore();
    focusDraft();
  };
  query.oninput = look;
  $('.older').onclick = () => step(-1);
  $('.newer').onclick = () => step(1);
  $('.shut').onclick = shut;
  options.onclick = () => showSettings(settings.hidden);
  settings.onchange = ({target}) => {
    wanted[target.dataset.part] = target.checked;
    if (!wanted.messages && !wanted.steps) target.checked = wanted[target.dataset.part] = true;
    look();
  };
  note.onclick = ({target}) => {
    if ('all' in target.dataset) return searchAll(query.value.trim());
    if (!('steps' in target.dataset)) return;
    settings.querySelector('[data-part=steps]').checked = wanted.steps = true;
    look();
    query.focus();
  };
  document.addEventListener('pointerdown',({target}) => {
    if (!settings.hidden && !settings.contains(target) && !options.contains(target)) showSettings(false);
  },true);
  // A press in the sidebar or in another chat.
  window.addEventListener('blur',() => showSettings(false));
  bar.addEventListener('keydown',event => {
    const isF3 = event.key === 'F3';
    if (event.key === 'Escape') {
      if (settings.hidden) shut();
      else {
        showSettings(false);
        options.focus();
      }
    } else if (isF3 || event.key === 'Enter' && event.target === query) step(event.shiftKey ? 1 : -1);
    else return;
    event.preventDefault();
    event.stopPropagation();
  });
  let waits;
  new MutationObserver(() => {
    clearTimeout(waits);
    if (!bar.hidden) waits = setTimeout(() => {if (!bar.hidden && !walking) lookAgain()},150);
  }).observe(area,{childList:true,characterData:true,subtree:true});
  new ResizeObserver(fit).observe(bar);
  return {
    open,reveal,
    /** The search over all chats ended. */
    clear() {if (bar.hidden) {run++;clear()}},
    archived(isIt) {restoreButton.hidden = !isIt}
  };
};
