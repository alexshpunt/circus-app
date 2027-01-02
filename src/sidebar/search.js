// The search over all chats. Its results take the place of the tree and stay until the field is empty again. Over the
// rows of a page that can be searched, such as the Inbox, the same field filters these rows.
const finder = $('.finder'),found = $('#found'),query = $('.finder input'),clearButton = $('.finder .clear');
function searchHint() {
  const {title,key} = require('shortcuts');
  finder.querySelector('kbd').textContent = key('findAll');
  query.title = title('findAll',query.placeholder.replace('…',''));
  query.setAttribute('aria-label',query.title);
}
searchHint();
require('shortcuts').watch(searchHint);
const settingsButton = $('.find-options'),settings = $('.find-settings'),settingsNote = $('.find-note');
const PARTS = [['names','Names','Names of the chats'],['messages','Messages','What you and the agent wrote'],['steps','Steps','Commands, files and output of the agent']];
const PLACES = [['archive','Archive','Also the closed chats'],['sessions','Agent sessions','Conversations that an agent has on disk and Circus does not, by name']];
const DEFAULT = {names:true,messages:true,steps:false,archive:true,sessions:true};
const FROM = {user:'You',agent:'Agent',step:'Step',circus:'Circus'},SHOWN_SESSIONS = 4;
const wanted = {...DEFAULT};
// more: the chats and blocks that show all hits. shownHits: the drawn hits by the chat.
let more = new Set(),jump = 0,shownHits = new Map();
// What stands over the tree, see sections.js, and the words for the chats, while the field belongs to the page.
let shownRows,kept = '';

const pageHasField = () => !!shownRows?.searches;
const chatText = () => pageHasField() ? kept : query.value;
const chatWords = () => wordsOf(chatText());
const ownChats = () => [...topics(state.root),...topics(state.root,true)];
const searched = () => [...topics(state.root),...wanted.archive ? [...topics(state.root,true),...closedChats()] : []];
/** A chat of the user in this folder. */
const chatIn = (folder, machine) => ownChats().find(chat => {
  const place = shell.sessionOf(chat);
  return place?.folder === folder && place.machine === machine;
});
const again = (name, action) => '<button class="again" data-'+action+'>'+name+'</button>';

function quoteHtml({from,quote}, words) {
  const {name,text:said} = from === 'user' || from === 'circus' ? readQuote(quote) ?? {} : {};
  return '<b>'+esc(name ?? FROM[from])+':</b> '+marked(said ?? quote,words,esc);
}
function card({chat,named,hits,count,isOld,address,terminal}, words) {
  const isOpen = more.has(chat.id),shown = isOpen ? hits : hits.slice(0,SHOWN_HITS),rest = count-shown.length;
  shownHits.set(chat.id,shown);
  return '<div class="entry"><div class="row topic'+(chat === state.selected ? ' current' : '')+(chat.awake === false ? ' s-asleep' : '')+'" style="'+chatFill(chat)+'"><button class="primary" data-hit="'+chat.id+'"'+(terminal ? ' data-terminal="'+esc(terminal)+'"' : '')+' title="'+esc(terminal ? 'Open the terminal '+address+' in '+chat.name : chat.name)+'">'
    +chatIcon(chat)+'<span class="name">'+(named ? marked(chat.name,words,esc) : esc(chat.name))+'</span>'+(address ? text('word',address) : chat.parked ? text('word',isDeletedByUser(chat) ? 'Deleted' : chat.closed ? 'Closed' : 'Archive') : '')+'</button></div>'
    +(hits.length ? '<div class="hits">'+shown.map((hit,n) => '<button data-hit="'+chat.id+'" data-n="'+n+'" title="Open the chat at this place'+(hit.time ? ' · '+esc(ageOf(hit.time)) : '')+'"><span>'+quoteHtml(hit,words)+'</span></button>').join('')
      +(rest > 0 ? isOpen || isOld ? '<span class="rest">'+rest+' more in this chat</span>' : '<button class="rest" data-more="'+chat.id+'">'+rest+' more in this chat</button>' : '')+'</div>' : '')+'</div>';
}
function block(name, look, body, count = '') {
  const shown = projectAppearance({appearance:look});
  return '<div class="entry project" '+projectStyle(shown)+'><div class="row group plain">'+projectIcon(shown)+text('name',name)+(count ? text('word',count) : '')+'</div><div class="children">'+body+'</div></div>';
}
// The projects around the results, in the order of the sidebar. A chat with the words in its name goes first.
// closed: the results that are closed chats, by their project.
function branch(parent, results, closed, words) {
  const own = [...chatsOf(parent).filter(chat => !isClosedChat(chat)).map(chat => results.get(chat)).filter(Boolean),...closed.get(parent) ?? []].sort((a,b) => b.named-a.named);
  const inside = parent.children.filter(({type}) => type !== 'topic').map(child => {
    const body = branch(child,results,closed,words);
    return body && block(child.name,projectAppearance(child),body);
  });
  return own.map(result => card(result,words)).join('')+inside.join('');
}
function sessionsBlock(words) {
  if (!wanted.sessions) return '';
  const all = storedWith(words),shown = more.has('stored') ? all : all.slice(0,SHOWN_SESSIONS),own = [...lists.values()];
  const asking = [...new Set(own.filter(({state}) => state === 'asking').map(({name}) => name))];
  const failed = own.filter(({state}) => state === 'failed');
  const rows = shown.map(({agent,title,folder,updatedAt,sessionId,machine}) => {
    const name = title || 'Untitled session',facts = [machine && esc(machine),marked(folder,words,esc),updatedAt && ageOf(updatedAt)];
    return '<div class="entry"><div class="row topic two-lines"><button class="primary" data-stored="'+esc(sessionId)+'" title="'+esc(name)+'">'
      +chatIcon({harness:agent})+'<span class="lines"><span class="name">'+marked(name,words,esc)+'</span><small>'+facts.filter(Boolean).join(' · ')+'</small></span></button></div></div>';
  }).join('');
  const notes = (all.length > shown.length ? '<button class="rest" data-more="stored">'+(all.length-shown.length)+' more sessions</button>' : '')
    +(asking.length ? '<div class="empty">Asking '+esc(asking.join(', '))+'…</div>' : '')
    +failed.map(({name,machine,error}) => '<div class="empty" title="'+esc(error)+'">'+esc(name+(machine ? ' on '+machine : ''))+' did not answer. '+again('Try again','again')+'</div>').join('');
  return rows || notes ? block('Agent sessions',{icon:'History',color:'none'},rows+notes,all.length ? String(all.length) : '') : '';
}
function hostNotes() {
  const all = [...hosts];
  return all.filter(([,{state}]) => state === 'failed').map(([machine,{error}]) => '<div class="empty">'+esc(machineName(machine)+' was not searched: '+error)+'. '+again('Try again','again')+'</div>').join('')
    +(all.some(([,{state}]) => state === 'asking') ? '<div class="empty asking">Searching…</div>' : '');
}
function drawFound() {
  drawSettings();
  const words = chatWords();
  nav.classList.toggle('finding',!!words.length);
  if (pageHasField()) return;
  shownHits = new Map();
  if (!words.length) return found.replaceChildren();
  const {activeElement} = root,buttons = [...found.querySelectorAll('button')],at = buttons.indexOf(activeElement),top = found.scrollTop;
  const results = new Map();
  for (const chat of searched()) {
    const named = wanted.names && !chat.isNameless && fits(chat.name,words),{hits,count,isOld} = hitsOf(chat,words,wanted);
    if (named || hits.length) results.set(chat,{chat,named,hits,count,isOld});
  }
  // The owner of the address is what the user looks for, so it stands above the chats that only mention it.
  const owners = addressed.map(({chat,...place}) => {
    const result = results.get(chat) ?? {chat,hits:[],count:0};
    results.delete(chat);
    return card({...result,...place},words);
  }).join('');
  const closed = Map.groupBy([...results.values()].filter(({chat}) => isClosedChat(chat)),({chat}) => placeOfClosed(chat));
  const html = owners+branch(state.root,results,closed,words)+hostNotes()+sessionsBlock(words);
  const off = [...PARTS,...PLACES].filter(([key]) => !wanted[key]).map(([,name]) => name.toLowerCase());
  found.innerHTML = html || '<div class="empty">Nothing found for “'+esc(chatText().trim())+'”.'+(off.length ? ' Not searched: '+off.join(', ')+'. '+again('Search everywhere','everywhere') : '')+'</div>';
  found.scrollTop = top;
  const next = [...found.querySelectorAll('button')];
  if (at >= 0) (next[Math.min(at,next.length-1)] ?? query).focus({preventScroll:true});
}
function search() {
  const words = chatWords();
  more = new Set();
  askHosts(searched(),words,wanted,drawFound);
  askForAddress(searched(),words,drawFound);
  if (words.length && wanted.sessions) askForSessions(drawFound);
  // The hosts search in them too, so their answer begins the search again.
  if (words.length && wanted.archive) askForClosed(ownChats(),search);
  if (!words.length) shell.current()?.demo?.find?.clear();
  drawFound();
}

const isDefault = () => Object.keys(DEFAULT).every(key => wanted[key] === DEFAULT[key]);
function drawSettings() {
  finder.dataset.text = query.value ? 'yes' : 'no';
  const line = ([key,name,title]) => '<label title="'+title+'"><input type="checkbox" data-part="'+key+'" '+(wanted[key] ? 'checked' : '')+'><span>'+name+'<small>'+title+'</small></span></label>';
  const {part} = root.activeElement?.dataset ?? {};
  settings.innerHTML = '<h2>Look in</h2>'+PARTS.map(line).join('')+'<h2>Also search</h2>'+PLACES.map(line).join('');
  const on = [...PARTS,...PLACES].filter(([key]) => wanted[key]).map(([,name]) => name).join(', ');
  settingsNote.hidden = isDefault();
  settingsNote.innerHTML = '<span title="'+on+'">'+(Object.values(wanted).every(Boolean) ? 'Everything' : on)+'</span><button data-reset>Reset</button>';
  if (part) settings.querySelector('[data-part='+part+']')?.focus();
}
function showSettings(open) {
  if (!open) sheet.close(settings);
  settings.hidden = !open;
  if (open) sheet.open(settings,() => showSettings(false));
  settingsButton.setAttribute('aria-expanded',open);
  if (open) settings.querySelector('input').focus();
}
settingsButton.onclick = () => showSettings(settings.hidden);
settings.onchange = ({target}) => {
  const {part} = target.dataset;
  wanted[part] = !wanted[part];
  // Without a part of the text there is nothing to look in.
  if (!PARTS.some(([key]) => wanted[key])) wanted[part] = true;
  search();
};
settingsNote.onclick = ({target}) => {
  if (!target.matches('[data-reset]')) return;
  Object.assign(wanted,DEFAULT);
  search();
  query.focus();
};
root.addEventListener('pointerdown',({target}) => {
  if (!settings.hidden && !settings.contains(target) && !settingsButton.contains(target)) showSettings(false);
});
// A press in a chat takes the focus from the page of the window. The sidebar comes into this page after its start.
function attachSearch() {
  shell.page.addEventListener('blur',() => showSettings(false));
}
settings.onkeydown = event => {
  if (event.key !== 'Escape') return;
  event.stopPropagation();
  showSettings(false);
  settingsButton.focus();
};

// A page of the window came, has other rows or is gone. A page with a field starts with an empty one.
function takeField(page) {
  const had = pageHasField(),isNew = page?.title !== shownRows?.title;
  if (!had) kept = query.value;
  shownRows = page;
  nav.classList.toggle('searches',pageHasField());
  if (pageHasField() && isNew) query.value = '';
  if (had && !pageHasField()) query.value = kept;
  const name = page?.searches ?? 'Search chats…';
  query.placeholder = name;
  searchHint();
  drawFound();
}
/** The rows of the page that have the words of the field. */
function filterRows(page) {
  const words = pageHasField() ? wordsOf(query.value) : [];
  if (!words.length) return page;
  const keep = rows => rows.map(row => row.rows ? {...row,rows:keep(row.rows)} : {...row,hits:row.find?.(words)})
    .filter(({rows,name,about,title,search,hits}) => rows ? rows.length : hits?.length || fits([name,about,title,search].join(' '),words));
  const groups = page.groups.map(group => ({...group,rows:keep(group.rows)}))
    .filter(({rows}) => rows.length)
    .map(group => ({...group,note:group.note && group.rows.length,buttons:group.buttonsOf?.(group.rows.map(({id}) => id)) ?? group.buttons}));
  return {...page,groups,empty:'Nothing found for “'+query.value.trim()+'”.'};
}
query.oninput = () => {
  if (pageHasField()) {
    finder.dataset.text = query.value ? 'yes' : 'no';
    return showSections(shownRows);
  }
  found.scrollTop = 0;
  search();
};
clearButton.onclick = clearSearch;
function clearSearch() {
  query.value = '';
  query.oninput();
  query.focus();
}
/** words: what to search, or nothing for the words before. inPage: a page without a field stays. */
function openSearch(words, inPage) {
  if (inPage && !pageHasField()) return;
  if (onPage() && !pageHasField()) closeSections(true);
  if (mount.hidden) showPanel(true);
  if (words) {
    query.value = words;
    query.oninput();
  }
  query.focus();
  query.select();
}
function leaveSearch() {
  if (overlayMode()) showPanel(false);
  chat().demo.focusDraft();
}
// The first place that the field found on the first page, or else its row.
function firstOnPage() {
  const row = sections.querySelector('[data-section]');
  return row?.closest('.entry').querySelector('[data-hit]') ?? row;
}
nav.addEventListener('keydown',event => {
  const {activeElement} = root,isField = activeElement === query,rows = onPage() ? [] : [...found.querySelectorAll('button')],at = rows.indexOf(activeElement);
  if (!isField && at < 0 || event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.key === 'Escape') {
    if (at >= 0) query.focus();
    else if (query.value) clearSearch();
    // A page that keeps the chat ends only with Back.
    else if (onPage() && !chat().demo.pages.keepsChat()) closeSections();
    else leaveSearch();
  } else if (event.key === 'Enter' && isField) (onPage() ? firstOnPage() : rows.find(({dataset}) => dataset.hit || dataset.stored))?.click();
  else if (event.key === 'ArrowDown' && rows.length) rows[Math.min(at+1,rows.length-1)].focus();
  else if (event.key === 'ArrowUp' && at >= 0) (rows[at-1] ?? query).focus();
  else return;
  event.preventDefault();
  event.stopPropagation();
},true);
const foundChat = id => get(id) ?? closedChats().find(chat => chat.id === id);
found.onclick = ({target}) => {
  const {hit,n,stored,terminal,more:id,...action} = target.closest('button')?.dataset ?? {},words = chatWords();
  if (id) {
    more.add(id);
    const own = more,item = foundChat(id);
    if (item) askForAll(item,words,wanted).then(drawFound,error => {
      // A new search ended this one.
      if (own !== more) return;
      more.delete(id);
      chat().demo.toast(item.name+': '+error.message);
      drawFound();
    });
    return drawFound();
  }
  if ('again' in action) {
    askForSessions(drawFound,true);
    return search();
  }
  if ('everywhere' in action) {
    for (const part of Object.keys(wanted)) wanted[part] = true;
    return search();
  }
  if (stored) return openStored(storedWith(words).find(({sessionId}) => sessionId === stored));
  if (!hit) return;
  const chosen = foundChat(hit),place = shownHits.get(hit)?.[n];
  openFound(chosen);
  if (place) whenShown(chosen,++jump,() => chat().demo.find?.reveal(place,words));
  if (terminal) whenShown(chosen,++jump,() => openTerminal(terminal,jump));
};
// A chat that just opened gets its terminals a moment later.
const TERMINAL_TRIES = 50;
async function openTerminal(id, number) {
  for (let tries = 0; tries < TERMINAL_TRIES; tries++) {
    if (number !== jump) return;
    if (await chat().demo.panelFind?.openThing(id)) return;
    await new Promise(done => setTimeout(done,100));
  }
  chat().demo.toast('This terminal is not in the chat any more.');
}
/** A chat of the search. One that no row shows gets its place in the tree. */
function openFound(chosen) {
  if (!get(chosen.id)) attachUnder(placeOfClosed(chosen),chosen);
  if (state.selected !== chosen) selectTopic(chosen,false,chosen.parked);
  else if (overlayMode()) showPanel(false);
}
// The session continues in a chat, in the project whose chats have the same folder.
function openStored({agent,machine,folder,title,sessionId,updatedAt}) {
  const same = chatIn(folder,machine);
  const name = title || 'Untitled session',stored = {title:name,real:{session:sessionId,updatedAt},state:{machine:machine ?? folders.here,harness:agent,folder}};
  selectTopic(attach(projectOf(same ?? state.selected),topic(name,folder,{harness:agent,stored})));
}
// Runs as soon as the page of the chat is there.
const OPENING_TRIES = 300;
function whenShown(item, number, run, tries = 0) {
  if (number !== jump || tries > OPENING_TRIES || state.selected !== item) return;
  if (displayed === item && shell.ready(item.id)) return run();
  setTimeout(whenShown,60,item,number,run,tries+1);
}
drawSettings();
