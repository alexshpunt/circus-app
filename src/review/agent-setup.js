// What the window shows in each state of the installation of agents. The names are in bar.html, the agents of each state in
// agents/setup-source.js.
const PAGES = {skipped:null,none:'agents',two:'agents',agent:'agent-codex'};

/** setup: see agents/setup.js. settings: see settings/index.js. */
module.exports = function showScene(name, {setup,settings}) {
  if (!(name in PAGES)) setup.openDialog();
  // The sidebar comes when the window has loaded, and it has the rows of the settings.
  else if (PAGES[name]) {
    const open = () => setTimeout(() => settings.open(PAGES[name]));
    if (document.readyState === 'complete') open();
    else window.addEventListener('load',open,{once:true});
  }
};
