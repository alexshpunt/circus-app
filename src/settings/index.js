// The settings are a page of the window. Their sections are in the sidebar. Without a sidebar next to them they are here,
// above or next to the chosen one.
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
 * last: the section stays below those that come later.
 * known: whether the settings came from the agent host. A section with a known() of its own does not need that host.
 */
module.exports = function createSettings({sections:first,known,toast,pages}) {
  const sections = [...first];
  const page = pages.add({id:'settings',title:'Settings',choose:open,rows:() => ({
    groups:groups().map(name => ({name,look:LOOKS[name],rows:sections.filter(({group}) => group === name)
      .map(section => ({id:section.id,name:section.name,icon:section.icon,agent:section.agent,chosen:section === current}))}))
  })});
  const {view} = page;
  const groups = () => [...new Set(sections.map(({group}) => group))];
  const items = group => sections.filter(section => section.group === group)
    .map(({id,name}) => `<button class="pop-row" data-section="${id}">${name}</button>`).join('');
  page.head.insertAdjacentHTML('beforeend','<h1>Settings</h1>');
  view.insertAdjacentHTML('beforeend','<div class="settings-body"><nav aria-label="Sections"></nav><div class="settings-page"></div></div>');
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
    current.shown?.();
  }
  const isKnown = section => (section.known ?? known)();
  function open(id = [current,...sections].find(section => section && isKnown(section))?.id) {
    const section = sections.find(section => section.id === id);
    if (!section || !isKnown(section)) return toast('The settings come from the agent host, and it does not answer yet.');
    choose(id);
    page.open();
  }
  function redraw() {
    drawNav();
    page.update();
  }
  return {
    open,
    /** Returns the function that takes the section away. */
    add(section) {
      const last = sections.findIndex(({last}) => last);
      sections.splice(last < 0 ? sections.length : last,0,section);
      redraw();
      return () => {
        sections.splice(sections.indexOf(section),1);
        if (current === section) {
          current = undefined;
          if (page.isOpen()) choose(sections.find(isKnown).id);
        }
        redraw();
      };
    },
    paint() { if (page.isOpen()) current.paint(); }
  };
};
