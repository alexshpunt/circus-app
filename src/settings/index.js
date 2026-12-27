// The settings take the place of the chats. The sections are in the sidebar of the window. Without a sidebar next to
// them they are here, above or next to the chosen one. The chat stays below as it was, and its agent works on.
const PASSED = /^(Ctrl\+(Shift|Alt)\+|Ctrl\+[-+=0]$)/;

/**
 * sections: [{id,group,name,icon,box,paint()}], icon: a name from chat-icons.js. shown: tells the window that the settings opened, show another section or closed.
 * last: the section stays below those that come later.
 * known: whether the settings came from the agent host. A section with a known() of its own does not need that host.
 */
module.exports = function createSettings({sections:first,known,toast,backIcon,Pop,shown,focusChat}) {
  const sections = [...first];
  const view = document.createElement('section');
  view.id = 'settings';
  view.hidden = true;
  view.tabIndex = -1;
  view.setAttribute('aria-label','Settings');
  const groups = () => [...new Set(sections.map(({group}) => group))];
  const items = group => sections.filter(section => section.group === group)
    .map(({id,name}) => `<button class="pop-row" data-section="${id}">${name}</button>`).join('');
  view.innerHTML = `<header class="pane-head settings-head"><button class="icon-button" title="Back to the chat (Esc)" aria-label="Back to the chat">${backIcon}</button><h1>Settings</h1></header>
    <div class="settings-body"><nav aria-label="Sections"></nav><div class="settings-page"></div></div>`;
  document.body.append(view);
  view.querySelector('.settings-head button').onclick = close;
  view.querySelector('nav').onclick = event => {
    const {section} = event.target.closest('button')?.dataset ?? {};
    if (section) open(section);
  };
  let current;

  function drawNav() {
    view.querySelector('nav').innerHTML = groups().map(group => `<h2>${group}</h2>${items(group)}`).join('');
    markChosen();
  }
  drawNav();
  function markChosen() {
    for (const button of view.querySelectorAll('[data-section]')) {
      button.classList.toggle('chosen',button.dataset.section === current?.id);
      button.toggleAttribute('aria-current',button.dataset.section === current?.id);
    }
  }
  function choose(id) {
    current = sections.find(section => section.id === id);
    markChosen();
    view.querySelector('.settings-page').replaceChildren(current.box);
    current.paint();
  }
  function setOpen(open) {
    view.hidden = !open;
    document.body.classList.toggle('settings-open',open);
    shown(open);
  }
  const isKnown = section => (section.known ?? known)();
  function open(id = [current,...sections].find(section => section && isKnown(section))?.id) {
    const section = sections.find(section => section.id === id);
    if (!section || !isKnown(section)) return toast('The settings come from the agent host, and it does not answer yet.');
    Pop.close();
    choose(id);
    setOpen(true);
    window.focus();
    view.focus({preventScroll:true});
  }
  function leave() {
    if (view.hidden) return;
    // A text that is still in the field is a change too.
    if (view.contains(document.activeElement)) document.activeElement.blur();
    setOpen(false);
  }
  function close() {
    if (view.hidden) return;
    leave();
    focusChat();
  }
  // The window lists the sections too.
  function redraw() {
    drawNav();
    if (!view.hidden) shown(true);
  }
  return {
    open,close,leave,
    /** Returns the function that takes the section away. */
    add(section) {
      const last = sections.findIndex(({last}) => last);
      sections.splice(last < 0 ? sections.length : last,0,section);
      redraw();
      return () => {
        sections.splice(sections.indexOf(section),1);
        if (current === section) {
          current = undefined;
          if (!view.hidden) choose(sections.find(isKnown).id);
        }
        redraw();
      };
    },
    sections:() => sections.map(({id,group,name,icon}) => ({id,group,name,icon,chosen:id === current.id})),
    isOpen:() => !view.hidden,
    paint() { if (!view.hidden) current.paint(); },
    // The shortcuts of the chat wait. Those of the window go on. Returns whether the key ends here.
    takeKey(event, name) {
      if (view.hidden) return false;
      if (name !== 'Esc') return !PASSED.test(name);
      event.preventDefault();
      close();
      return true;
    }
  };
};
