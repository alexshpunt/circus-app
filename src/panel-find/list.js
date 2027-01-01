// Search in all tabs of the side panel. The list lies over the current tab, and Escape leads back to it.
const icon = require('action-icons'),{cross} = require('cross'),{createCard} = require('cards'),{panel:magnifier} = require('find-icons');
const {fits,marked,quoteOf,wordsOf} = require('find-text');
const OPEN = {name:'Open tabs and terminals',icon:'panel'};

/**
 * sources(): [{name, read()}]. read() resolves with things: {name, note, icon, lines(), group, open(), href}. lines() can be
 * a promise. A thing with a group {name, icon} is no tab, unless it has isTab: then it opens in one. A source with isHere
 * has the tab in use, and its groups come first. openedTab(words): the text of a tab has the words, and the tab is
 * open now. searchAll(text): in all chats. leave(): the focus goes back to the tab.
 */
module.exports = function createList({layer,esc,sources,openedTab,searchAll,leave,closed}) {
  const box = Object.assign(document.createElement('section'),{className:'panel-search',hidden:true});
  box.setAttribute('role','search');
  box.innerHTML = `<div class="panel-search-head"><div class="find-field">${magnifier}<input type="text" placeholder="Search this panel…" aria-label="Search this panel" spellcheck="false"><kbd></kbd>
    <button class="icon-button shut" title="Close (Esc)" aria-label="Close">${cross}</button></div></div><div class="panel-search-list"></div>`;
  layer.append(box);
  const hint = () => box.querySelector('kbd').textContent = require('shortcuts').key('findAll');
  hint();
  require('shortcuts').watch(hint);
  const query = box.querySelector('input'),list = box.querySelector('.panel-search-list');
  // things: {…, lines}, those that are here. waiting: how many sources and texts still come. lost: the names of the others.
  let things = [],waiting = 0,lost = new Set(),run = 0,isPlanned = false;
  // The groups that the user closed.
  const folded = new Set();

  async function readThing(thing, mine) {
    const entry = {...thing,lines:[]};
    things.push(entry);
    if (!thing.lines) return;
    waiting++;
    try {
      const lines = await thing.lines();
      if (mine === run) entry.lines = lines;
    } catch {
      if (mine === run) lost.add(thing.name);
    }
    if (mine !== run) return;
    waiting--;
    drawSoon();
  }
  function read() {
    const mine = ++run;
    things = [];
    lost = new Set();
    waiting = 0;
    for (const {name,read:give,isHere} of sources()) {
      waiting++;
      Promise.resolve().then(give).then(found => {if (mine === run) for (const thing of found) readThing({...thing,isHere:!!isHere},mine)},
        () => {if (mine === run) lost.add(name)}).then(() => {
        if (mine !== run) return;
        waiting--;
        drawSoon();
      });
    }
  }
  function drawSoon() {
    if (isPlanned) return;
    isPlanned = true;
    requestAnimationFrame(() => {
      isPlanned = false;
      if (!box.hidden) draw();
    });
  }
  /** Where the words are: in the name with its note, or in one line. */
  function match(thing, words) {
    if (fits(`${thing.name} ${thing.note ?? ''}`,words)) return {thing,text:thing.note ?? ''};
    const line = thing.lines.find(text => fits(text,words));
    return line && {thing,text:quoteOf(line,words),isInside:true};
  }
  function rowOf({thing,text,isInside}, words) {
    const row = document.createElement(thing.href ? 'a' : 'button');
    row.className = 'view-row';
    row.title = thing.href ?? 'Open '+thing.name;
    if (thing.href) Object.assign(row,{href:thing.href,target:'_blank',rel:'noopener noreferrer'});
    row.innerHTML = `${!thing.group && thing.icon ? icon(thing.icon) : ''}<span>${marked(thing.name,words,esc)}</span><small>${marked(text,words,esc)}</small>`;
    row.addEventListener('click',async () => {
      if (thing.href) return;
      hide();
      await thing.open();
      if (isInside && (!thing.group || thing.isTab)) openedTab(query.value.trim());
    });
    return row;
  }
  function note(text, ...buttons) {
    const line = Object.assign(document.createElement('div'),{className:'find-note'});
    line.append(Object.assign(document.createElement('span'),{textContent:text}));
    for (const [name,title,run] of buttons) {
      const button = Object.assign(document.createElement('button'),{textContent:name,title});
      button.onclick = run;
      line.append(button);
    }
    return line;
  }
  function draw() {
    const words = wordsOf(query.value),hadFocus = list.contains(document.activeElement) && [...list.querySelectorAll('.view-row')].indexOf(document.activeElement);
    const top = list.scrollTop,parts = [];
    const groups = new Map([[OPEN.name,{...OPEN,rows:[]}]]);
    for (const thing of words.length ? things : []) {
      const found = match(thing,words),group = thing.group ?? OPEN;
      if (!found) continue;
      if (!groups.has(group.name)) groups.set(group.name,{...group,isHere:thing.isHere,rows:[]});
      groups.get(group.name).rows.push(rowOf(found,words));
    }
    for (const {name,icon:sign,rows} of [...groups.values()].sort((a, b) => !!b.isHere - !!a.isHere)) {
      if (!rows.length) continue;
      const lead = Object.assign(document.createElement('span'),{className:'panel-search-lead',innerHTML:icon(sign)});
      const card = createCard({name,lead,isCarrier:true,open:!folded.has(name),toggled:isOpen => isOpen ? folded.delete(name) : folded.add(name)});
      card.note(String(rows.length));
      card.body.append(...rows);
      parts.push(card.element);
    }
    if (!words.length) parts.push(note('Finds words in the open tabs, the terminals, the tasks of the project, the memory and all that this chat has shown.'));
    else {
      if (waiting) parts.push(note('Searching…'));
      else if (!parts.length) parts.push(note('Nothing in this panel.',['Search all chats','Search the names and messages of all chats',() => {hide();searchAll(query.value.trim())}]));
      if (lost.size) parts.push(note('Not searched: '+[...lost].join(', '),['Try again','Read them again',() => {read();draw()}]));
    }
    list.replaceChildren(...parts);
    list.scrollTop = top;
    if (hadFocus !== false) (list.querySelectorAll('.view-row')[hadFocus] ?? query).focus({preventScroll:true});
  }
  function open(text) {
    if (box.hidden) read();
    box.hidden = false;
    if (text !== undefined) query.value = text;
    draw();
    query.focus();
    query.select();
  }
  function hide() {
    if (box.hidden) return;
    box.hidden = true;
    run++;
    closed();
  }
  function shut() {
    hide();
    leave();
  }
  function walk(by) {
    const rows = [...list.querySelectorAll('.view-row')].filter(row => row.checkVisibility()),next = rows.indexOf(document.activeElement)+by;
    if (next < 0) query.focus();
    else rows[Math.min(next,rows.length-1)]?.focus();
  }
  query.oninput = () => {
    list.scrollTop = 0;
    draw();
  };
  box.querySelector('.shut').onclick = shut;
  box.addEventListener('keydown',event => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === 'Escape') {
      if (document.activeElement !== query && query.value) query.focus();
      else if (query.value) {
        query.value = '';
        draw();
      } else shut();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') walk(event.key === 'ArrowDown' ? 1 : -1);
    else if (event.key === 'Enter' && event.target === query) list.querySelector('.view-row')?.click();
    else return;
    event.preventDefault();
    event.stopPropagation();
  });
  return {open,hide,shut,isOpen:() => !box.hidden};
};
