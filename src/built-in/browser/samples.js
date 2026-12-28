// A browser of the user in the side panel, with comments on its pages as in Files.
// Each choice in a new tab opens another one. The prototype draws its few pages in place and has no network.
const {known,addressOf,searchUrl,pageAt} = require('./pages');
const {bar,noteBar,menuTool,showLoading} = require('./bar');
const createSampleHistory = require('./sample-history');
const createHistoryView = require('./history-view');
const shareChanges = require('./bookmark-changes');
const createStar = require('./bookmark-star');
const createBookmarkStart = require('./bookmark-start');
const createAddressField = require('./address-field');
const asIs = url => url;
const LOAD = 350;
// Every part of a page can be marked, not only its text.
const PARTS = 'a,label,input,figure,form,header,.brand';

module.exports = function startSamples(circus) {
  const {kit} = circus,{icon,textIcon,clock,row:rowHtml} = kit,history = createSampleHistory(),bookmarks = shareChanges(history.bookmarks);
  const tabs = circus.addTabs({name:'Browser',icon:'browser',before:'Terminals',open:() => openBrowser()});
  const comments = circus.addComments({open:openBrowser,knows:mark => Object.hasOwn(known,mark.artifact)});
  const {anchorOf,restoreNote} = comments;

  // Puts a note on a page that was drawn again, at the same place and with the same text.
  function putBack(note,anchor,doc) {
    const {target,range} = restoreNote([doc],{artifact:doc.name,scope:note.scope,quote:note.quote,anchor});
    return Object.assign(note,{doc,target,range});
  }

  function openBrowser(address = '') {
    const tab = tabs.create(),root = tab.box;
    root.classList.add('browser');
    root.innerHTML = `<div class="review-head">${bar(textIcon,menuTool(textIcon,'bookmarks, browsing history'))}${noteBar}</div>
    <div class="review-stage"><div class="browser-start"><div class="view-rows bookmark-rows" role="group" aria-label="Bookmarks"></div><div class="view-rows" role="group" aria-label="Pages"></div></div></div>`;
    const find = selector => root.querySelector(selector);
    const field = find('.address'),stage = find('.review-stage'),start = find('.browser-start'),menu = find('.page-menu');
    const [back,forward,reload] = root.querySelectorAll('[data-go]');
    // Each address keeps its page, so Back returns to it as it was.
    const docs = new Map(),trail = [''];
    let at = 0,doc,loading,recorded;

    const pageOf = note => note.doc.host || note.doc;
    const content = comments.addContent({root,bar:find('.note-bar'),stage,parts:PARTS,
      current:() => doc,docs:() => [...docs.values()],isShown:tab.isCurrent,isReady:() => !!doc,
      shows:note => pageOf(note) === doc,
      open(note) {
        visits.close();
        if (pageOf(note) !== doc) visit(note.doc.name,true);
        if (!tab.isCurrent()) tab.open();
      },
      changed() {
        for (const entry of docs.values()) adopt(entry);
        drawBar();
        notes.refresh();
      }});
    const {notes,drawing,passages:{pick,watch}} = content;

    createAddressField({field,history,kit,urlOf:addressOf,searchUrl,shownUrl:asIs,readableUrl:asIs,visit,openNew:openBrowser});
    const visits = createHistoryView({root,history,bookmarks,kit,readableUrl:asIs,visit,openNew:openBrowser,repaint:() => showPage(),leave:() => (doc?.page ?? field).focus({preventScroll:true})});

    const star = createStar({button:find('.bookmark'),bookmarks,kit,current:() => doc && !doc.failed && !visits.isOpen() ? {url:doc.name,title:doc.title} : null});
    const saved = createBookmarkStart({box:find('.bookmark-rows'),bookmarks,kit,shownUrl:asIs,readableUrl:asIs,visit,openNew:openBrowser});
    bookmarks.onChange(tab,() => {
      star.look();
      visits.refresh();
      saved.draw();
    });
    const titleOf = () => visits.isOpen() ? visits.title() : doc?.title || 'Browser';
    function draw(entry) {
      const content = pageAt(entry.name);
      entry.title = entry.scope = entry.label = content.title;
      entry.failed = content.failed;
      entry.page.innerHTML = content.html;
      content.start?.(entry.page);
    }
    function adopt(entry) {
      comments.adopt(entry,notes,{
        again:note => putBack(note,anchorOf(note),entry),
        restore(mark) {
          const note = restoreNote([entry],mark);
          return Object.assign(note,!note.pin && {source:entry.placeOf(note.scope)});
        }
      });
    }
    function docAt(address) {
      if (docs.has(address)) return docs.get(address);
      const page = document.createElement('div'),entry = {name:address,page,shots:drawing,placeOf:scope => entry.title === scope ? scope : entry.title + ' · ' + scope};
      page.className = 'review-page';
      page.tabIndex = 0;
      page.setAttribute('aria-label',address);
      docs.set(address,entry);
      stage.append(page);
      draw(entry);
      watch(entry);
      page.addEventListener('click',event => {
        const link = event.target.closest('a[href]');
        if (!link || event.defaultPrevented) return;
        event.preventDefault();
        visit(link.getAttribute('href'));
      });
      adopt(entry);
      return entry;
    }
    function drawBar() {
      back.disabled = !at && !visits.isOpen();
      forward.disabled = at === trail.length - 1;
      reload.disabled = !trail[at];
      showLoading(reload,loading,textIcon);
      content.show();
      stage.setAttribute('aria-busy',String(!!loading));
    }
    function showPage() {
      doc = trail[at] ? docAt(trail[at]) : undefined;
      const inside = stage.contains(document.activeElement);
      start.hidden = !!doc;
      for (const entry of docs.values()) entry.page.hidden = entry !== doc;
      if (inside) doc?.page.focus({preventScroll:true});
      field.value = visits.isOpen() ? '' : trail[at];
      if (doc && !doc.failed && doc.name !== recorded) history.record(doc.name,doc.title);
      recorded = doc?.name;
      tab.rename(titleOf());
      star.show();
      drawBar();
      notes.refresh();
    }
    function stop() {
      if (!loading) return;
      clock.cancel(loading);
      loading = null;
    }
    // The old page stays until the new one is there. A later choice cancels this one.
    function load(done) {
      stop();
      notes.close();
      pick(false);
      loading = clock.after(() => {
        loading = null;
        if (root.isConnected) done();
      },LOAD);
      drawBar();
    }
    function visit(address,now) {
      const next = addressOf(address);
      if (!next) return;
      visits.close();
      const arrive = () => {
        if (next !== trail[at]) trail.splice(++at,Infinity,next);
        showPage();
      };
      field.value = next;
      now ? (stop(),arrive()) : load(arrive);
    }
    function step(by) {
      if (trail[at + by] === undefined) return;
      stop();
      notes.close();
      pick(false);
      at += by;
      showPage();
    }
    function again() {
      if (!doc) return;
      load(() => {
        const own = notes.annotations.filter(note => note.doc === doc && !note.doc.shot).map(note => [note,anchorOf(note)]);
        draw(doc);
        for (const [note,anchor] of own) putBack(note,anchor,doc);
        showPage();
      });
    }
    function cancel() {
      stop();
      field.value = trail[at];
      drawBar();
    }

    const goBack = () => visits.isOpen() ? visits.dismiss() : step(-1);
    back.onclick = goBack;
    forward.onclick = () => step(1);
    reload.onclick = () => loading ? cancel() : again();
    menu.onclick = () => kit.menu({anchor:menu,align:'right',onPick:row => row.run(),items:[
      {name:'Bookmarks',key:'Ctrl+Shift+O',lead:icon('star'),run:() => visits.open('bookmarks')},
      {name:'Browsing history',key:'Ctrl+H',lead:icon('history'),run:() => visits.open('history')}
    ]});
    field.onfocus = () => field.select();
    field.onkeydown = event => {
      if (event.isComposing || !['Enter','Escape'].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Enter' && field.value.trim()) visit(field.value);
      else if (event.key === 'Escape') cancel();
      doc?.page.focus({preventScroll:true});
    };
    root.onkeydown = event => {
      const key = event.key.toLowerCase(),anyCommand = (event.ctrlKey || event.metaKey) && !event.altKey,command = anyCommand && !event.shiftKey;
      if (event.altKey && key === 'arrowleft') goBack();
      else if (event.altKey && key === 'arrowright') step(1);
      else if (key === 'f5' || command && key === 'r') again();
      else if (command && key === 'l') field.focus();
      else if (command && key === 'h') visits.toggle('history');
      else if (anyCommand && event.shiftKey && key === 'o') visits.toggle('bookmarks');
      else if (command && key === 'd') {
        if (!event.repeat) star.toggle();
      }
      else if (key === 'escape' && visits.isOpen()) visits.dismiss();
      else if (key === 'escape' && loading) cancel();
      else return;
      event.preventDefault();
      event.stopPropagation();
    };
    const rows = find('[aria-label=Pages]'),pages = Object.entries(known);
    rows.innerHTML = pages.map(([facts,{title}]) => rowHtml({name:title,icon:'browser',facts})).join('');
    rows.onclick = event => {
      const row = event.target.closest('.view-row');
      if (row) visit(pages[[...rows.children].indexOf(row)][0]);
    };

    const browser = {root,notes};
    comments.addTab(browser);
    saved.draw();
    tab.open();
    if (address) visit(address,true);
    else {
      drawBar();
      notes.refresh();
      field.focus({preventScroll:true});
    }
    return browser;
  }
  circus.openLinks(openBrowser);
};
