// The settings are a page of the window. Their sections are in the sidebar. Without a sidebar next to them they are here,
// above or next to the chosen one.
const {createBreadcrumbs} = require('breadcrumbs');
const {isPhone} = require('phone/index');
const actionIcon = require('action-icons');
const {hitsIn,reveal} = require('settings/search');
const LOOKS = {
  Agents:{icon:'Bot',color:'Blue'},
  Chat:{icon:'Chat',color:'Violet'},
  Sidebar:{icon:'Board',color:'Teal'},
  App:{icon:'Laptop',color:'Amber'}
};

/**
 * sections: [{id,group,name,icon,agent,box,paint()}], icon: a name from chat-icons.js. agent: the ID of the agent whose mark the
 * row has instead.
 * shown(): the user opened the section.
 * needsKeys: a phone does not have it.
 * last: the section stays below those that come later.
 * known: whether the settings came from the agent host. A section with a known() of its own does not need that host.
 */
module.exports = function createSettings({sections:first,known,toast,pages,Pop,harnessIcon}) {
  const sections = first.filter(({needsKeys}) => !isPhone || !needsKeys);
  const page = pages.add({id:'settings',title:'Settings',choose:show,takeBack:back,takeEscape:back,rows:() => ({
    backTitle:'Back (Esc)',searches:'Search settings…',
    groups:groups().map(name => ({name,look:LOOKS[name],rows:sections.filter(({group}) => group === name)
      .map(section => ({id:section.id,name:section.name,icon:section.icon,agent:section.agent,chosen:section === current,
        find:words => find(section,words)}))}))
  })});
  const {view} = page;
  const groups = () => [...new Set(sections.map(({group}) => group))];
  const items = group => sections.filter(section => section.group === group)
    .map(({id,name}) => `<button class="pop-row" data-section="${id}">${name}</button>`).join('');
  const path = createBreadcrumbs({Pop,leads:true}),title = document.createElement('h1'),button = page.head.querySelector('.page-back');
  page.head.append(path.element,title);
  new ResizeObserver(path.fit).observe(page.head);
  view.insertAdjacentHTML('beforeend','<div class="settings-body"><nav aria-label="Sections"></nav><div class="settings-page"></div></div>');
  view.querySelector('.settings-body>nav').onclick = event => {
    const {section} = event.target.closest('button')?.dataset ?? {};
    if (section) open(section);
  };
  const body = view.querySelector('.settings-page');
  // The sidebar starts a path. Links inside Settings extend it. A section keeps its unfinished form across sidebar visits.
  const forms = new WeakMap();
  let current,parents = [];
  // The pages that the search filled since the settings opened.
  let filled = new WeakSet();

  /** A page gets many of its fields when it shows, so the search paints those that did not show yet. */
  function find(section, words) {
    if (!isKnown(section)) return [];
    if (section !== current && !filled.has(section)) {
      filled.add(section);
      try {
        section.paint();
      } catch (error) {
        console.error(error);
      }
    }
    return hitsIn(section.box,section.name,words);
  }
  /** A row of the sidebar, or a place that the search found on its page. */
  function show(id, hit) {
    open(id);
    if (hit && current?.id === id) reveal(current.box,hit);
  }

  function place() {
    return {section:current,top:body.scrollTop,focus:document.activeElement};
  }
  function restore({top,focus}) {
    if (body.contains(focus)) focus.focus({preventScroll:true});
    else if (!body.contains(document.activeElement)) view.focus({preventScroll:true});
    body.scrollTop = top;
    if (body.contains(document.activeElement)) document.activeElement.scrollIntoView({block:'nearest'});
  }
  function header() {
    const form = forms.get(current),nested = !!form || !!parents.length;
    const part = ({name,agent},open) => ({name,icon:agent ? harnessIcon(agent) : actionIcon('settings'),title:'Back to ' + name,open});
    const parts = parents.map(({section},index) => part(section,() => returnTo(index)));
    if (form) parts.push(part(current,form.leave));
    page.head.classList.toggle('nested',nested);
    button.ariaLabel = nested ? 'Back' : 'Back to the chat';
    button.title = button.ariaLabel + ' (Esc)';
    title.textContent = form?.name ?? (nested || isPhone ? current.name : 'Settings');
    path.show(parts);
    path.fit();
  }
  function returnTo(index) {
    // When a link skips the page of an agent, also leave its login or logout form.
    forms.get(current)?.leave();
    const target = parents[index];
    parents.length = index;
    choose(target.section);
    page.open();
    restore(target);
  }
  function back() {
    const form = forms.get(current);
    if (form) form.back();
    else if (parents.length) returnTo(parents.length - 1);
    else return false;
    return true;
  }
  /**
   * Start before the list goes away. Finish after the form has restored the list, on Save as well as Cancel. back(): one step
   * inside a page that has several. Without it, Back leaves the page.
   */
  function step(box,name,leave,back = leave) {
    const section = sections.find(item => item.box.contains(box));
    if (!section) return () => {};
    const form = {name,leave,back,place:section === current && place()};
    forms.set(section,form);
    if (section === current) header();
    return () => {
      if (forms.get(section) !== form) return;
      forms.delete(section);
      if (section !== current) return;
      header();
      if (page.isOpen() && form.place) restore(form.place);
    };
  }

  function drawNav() {
    view.querySelector('.settings-body>nav').innerHTML = groups().map(group => `<h2>${group}</h2>${items(group)}`).join('');
    markChosen();
  }
  drawNav();
  function markChosen() {
    for (const button of view.querySelectorAll('[data-section]')) {
      button.classList.toggle('chosen',button.dataset.section === current?.id);
      button.toggleAttribute('aria-current',button.dataset.section === current?.id);
    }
  }
  function choose(section) {
    current = section;
    markChosen();
    body.replaceChildren(current.box);
    body.scrollTop = 0;
    header();
    current.paint();
    current.shown?.();
  }
  const isKnown = section => (section.known ?? known)();
  function open(id = [current,...sections].find(section => section && isKnown(section))?.id,inside = false) {
    const section = sections.find(section => section.id === id);
    if (!section || !isKnown(section)) return toast('The settings come from the agent host, and it does not answer yet.');
    if (inside && page.isOpen()) parents.push(place());
    else parents = [];
    if (!page.isOpen()) filled = new WeakSet();
    choose(section);
    page.open();
  }
  function redraw() {
    drawNav();
    page.update();
  }
  return {
    open,step,enter:id => open(id,true),
    /** Opens a section at one of its places, such as a project. */
    openAt(id, place) {
      open(id);
      if (current?.id === id) current.openAt(place);
    },
    /** Returns the function that takes the section away. */
    add(section) {
      const last = sections.findIndex(({last}) => last);
      sections.splice(last < 0 ? sections.length : last,0,section);
      redraw();
      return () => {
        sections.splice(sections.indexOf(section),1);
        parents = parents.filter(item => item.section !== section);
        if (current === section) {
          current = undefined;
          if (page.isOpen()) {
            if (parents.length) returnTo(parents.length - 1);
            else choose(sections.find(isKnown));
          }
        } else if (current) header();
        redraw();
      };
    },
    paint() { if (page.isOpen()) current.paint(); }
  };
};
