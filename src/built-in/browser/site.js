// The browser of the Windows app: real web pages in the side panel, each in a web view of the app over its tab.
const {bar,noteBar,menuTool,showLoading} = require('./bar');
const {urlOf,searchUrl,shownUrl,readableUrl,pageName} = require('./address');
const createHistory = require('./history');
const createHistoryView = require('./history-view');
const shareChanges = require('./bookmark-changes');
const createStar = require('./bookmark-star');
const createBookmarkStart = require('./bookmark-start');
const createAddressField = require('./address-field');
const savedPasswords = require('./password-key');
const signIn = require('./inside/sign-in');
const NO_PAGE = {url:'',title:'',loading:false,back:false,forward:false};

/** openPasswords: shows the saved passwords in Settings. */
module.exports = function startSites(circus,{openPasswords}) {
  const {webPages,passwords,kit} = circus,{icon,textIcon,menu:openMenu,toast} = kit;
  const tabs = circus.addTabs({name:'Browser',icon:'browser',before:'Terminals',open:() => openSite(),
    reopen:({url = '',title = ''}) => openSite({url,before:{title}})});
  circus.addComments({open:url => openSite({url}),knows:({artifact}) => /^https?:/.test(artifact)});
  const sites = new Set();
  // An older build of the app has no database, and so no history and no bookmarks.
  const history = circus.database && createHistory(circus.database),bookmarks = history && shareChanges(history.bookmarks);
  const lost = error => console.error('The browsing history does not answer:',error);

  // opened: the number of a page that another page opened. It has its address already.
  // before: {title} of a tab that comes back after a restart. It loads when the user comes to it, and leaves the focus.
  function openSite({url = '',opened,before} = {}) {
    // The page itself is gone after its tab was closed, so its address opens again.
    const tab = tabs.create({again:() => openSite({url:last}),state:stored}),root = tab.box;
    root.classList.add('browser');
    root.innerHTML = `<div class="review-head">${bar(textIcon,menuTool(textIcon,'saved passwords, bookmarks, browsing history, open in your browser'))}${noteBar}</div>
    <div class="review-stage site-stage"><div class="site-place"></div><div class="browser-start" hidden><div class="view-rows bookmark-rows" role="group" aria-label="Bookmarks"></div></div></div>`;
    const field = root.querySelector('.address'),stage = root.querySelector('.site-stage'),place = root.querySelector('.site-place'),menu = root.querySelector('.page-menu'),start = root.querySelector('.browser-start');
    const [back,forward,reload] = root.querySelectorAll('[data-go]');
    const site = {tab,get url() {return state.url || before && wanted},showPage:() => visits?.close()};
    let state = NO_PAGE,wanted = '',last = '',recorded = '',title = '';

    // For the next start of Circus. A page that still loads has no title of its own yet.
    function stored() {
      const isNew = wanted && wanted !== url;
      return {url:pageName(wanted || last),title:isNew ? '' : state.title || before?.title};
    }

    const page = webPages.connect(place,{opened,later:!!before,
      // Each address is a document of its own.
      comments:{tab,bar:root.querySelector('.note-bar'),stage,visit,uncover:() => site.showPage(),nameOf:({url}) => pageName(url)},
      inside:`() => ({signIn:${signIn}})`,
      aside:() => !start.hidden,
      onState(data) {
        state = data.url === 'about:blank' ? {...data,url:''} : data;
        if (!state.loading) wanted = '';
        last = state.url || last;
        remember();
        paint();
      },
      onOpen:opened => openSite({opened}),
      onClose:tab.close
    });
    const accounts = passwords && savedPasswords({button:menu,page:page.id,icon:icon('key'),passwords,openMenu,toast,openSettings:openPasswords});
    site.notes = page.notes;

    const openNew = url => openSite({url});
    if (history) createAddressField({field,history,kit,urlOf,searchUrl,shownUrl,readableUrl,visit,openNew});
    const visits = history && createHistoryView({root,history,bookmarks,kit,readableUrl,visit,openNew,repaint:() => paint(),leave() {
      if (state.url) page.focus();
      else field.focus({preventScroll:true});
    }});
    const showsVisits = () => !!visits?.isOpen();
    const star = history && createStar({button:root.querySelector('.bookmark'),bookmarks,kit,
      current:() => !wanted && !state.failed && !showsVisits() && /^https?:/.test(state.url) ? {url:state.url,title:state.title} : null});
    const saved = history && createBookmarkStart({box:start.firstElementChild,bookmarks,kit,shownUrl,readableUrl,visit,openNew});
    // A page that another page opened is empty only until it loads.
    const showStart = () => {start.hidden = !!opened || !!state.url || !!wanted || !saved || saved.isEmpty()};
    const drawStart = () => saved?.draw().then(showStart);
    bookmarks?.onChange(tab,() => {
      star.look();
      visits.refresh();
      drawStart();
    });

    function remember() {
      if (!history || state.loading || state.failed || !/^https?:/.test(state.url)) return;
      const address = pageName(state.url);
      if (address !== recorded) history.record(address,state.title).catch(lost);
      else if (state.title !== title) history.rename(address,state.title).catch(lost);
      recorded = address;
      title = state.title;
    }

    function paint() {
      const loading = !!wanted || state.loading;
      back.disabled = !state.back && !showsVisits();
      forward.disabled = !state.forward;
      reload.disabled = !state.url && !loading;
      menu.disabled = !state.url && !history;
      showLoading(reload,loading,textIcon);
      stage.setAttribute('aria-busy',String(loading));
      if (field !== document.activeElement) field.value = showsVisits() ? '' : shownUrl(wanted || state.url);
      tab.rename(showsVisits() ? visits.title() : state.url && state.title || before?.title && wanted === url && before.title || shownUrl(wanted) || 'Browser');
      showStart();
      star?.show();
    }
    function visit(address) {
      visits?.close();
      wanted = address;
      page.go(address);
      page.focus();
      field.blur();
      paint();
    }
    function stop() {
      wanted = '';
      page.stop();
      paint();
    }

    const goBack = () => showsVisits() ? visits.dismiss() : page.back();
    back.onclick = goBack;
    forward.onclick = page.forward;
    reload.onclick = () => reload.getAttribute('aria-label') === 'Stop' ? stop() : page.reload();
    menu.onclick = () => openMenu({anchor:menu,align:'right',onPick:row => row.run(),items:[
      ...accounts && state.url ? [accounts.row(state.url),{sep:true}] : [],
      ...visits ? [{name:'Bookmarks',key:'Ctrl+Shift+O',lead:icon('star'),run:() => visits.open('bookmarks')},
        {name:'Browsing history',key:'Ctrl+H',lead:icon('history'),run:() => visits.open('history')}] : [],
      ...state.url ? [{name:'Open in your browser',lead:textIcon('outside'),run:() => webPages.openOutside(state.url)}] : []
    ]});
    field.onfocus = () => field.select();
    field.onblur = paint;
    field.onkeydown = event => {
      if (event.isComposing || !['Enter','Escape'].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Enter') {
        if (field.value.trim()) visit(urlOf(field.value));
        return;
      }
      if (reload.getAttribute('aria-label') === 'Stop') stop();
      field.blur();
      if (showsVisits()) visits.dismiss();
      else if (state.url) page.focus();
    };
    root.onkeydown = event => {
      const key = event.key.toLowerCase(),anyCommand = (event.ctrlKey || event.metaKey) && !event.altKey,command = anyCommand && !event.shiftKey;
      if (event.altKey && key === 'arrowleft') goBack();
      else if (event.altKey && key === 'arrowright') page.forward();
      else if (key === 'f5' || command && key === 'r') page.reload();
      else if (command && key === 'l') field.focus();
      else if (command && key === 'h' && visits) visits.toggle('history');
      else if (anyCommand && event.shiftKey && key === 'o' && visits) visits.toggle('bookmarks');
      else if (command && key === 'd' && star) {
        if (!event.repeat) star.toggle();
        // The key came from the site.
        if (event.target === place) page.focus();
      } else if (key === 'escape' && showsVisits()) visits.dismiss();
      else return;
      event.preventDefault();
      event.stopPropagation();
    };

    tab.open();
    for (const other of sites) if (!other.tab.isOpen()) sites.delete(other);
    sites.add(site);
    if (!opened) drawStart();
    if (url && before) {
      wanted = last = url;
      page.go(url);
      paint();
    } else if (url) visit(url);
    else {
      paint();
      if (!opened && !before) field.focus({preventScroll:true});
    }
    return site;
  }

  // A page that is open already comes to the front, also while it still loads and after the site made its address longer.
  const byLink = new Map();
  const leadsTo = (link,url) => !url || url === link || new URL(link).pathname !== '/' && url.startsWith(link.replace(/\/$/,'') + '/');
  function show(url) {
    const own = byLink.get(url);
    const open = own?.tab.isOpen() && leadsTo(url,own.url) ? own : [...sites].find(site => site.tab.isOpen() && site.url === url);
    if (open) {
      open.showPage();
      open.tab.open();
    } else byLink.set(url,openSite({url}));
  }
  circus.openLinks(show);
};
