// The sidebar docks next to the workspace. A narrow overlay never changes the docked preference.
let collapsed = false;
const edge = $('#sidebarEdge');
const {isPhone,scale:phoneScale} = require('phone/index');
const overlayMode = () => isPhone || shell.box.clientWidth < 960;

function sidebarHint() {
  const button = workspace.toggle,{title,key} = require('shortcuts');
  button.title = title('sidebar',button.getAttribute('aria-label'));
  button.ariaKeyShortcuts = key('sidebar').replace('Ctrl+','Control+') || null;
}

/** isAtOnce: without the motion of a phone. */
function showPanel(visible, isAtOnce) {
  // A chat can finish loading while the sidebar holds the crash dialog.
  if (!visible && dialog.matches('[open]:has(.feedback)')) {
    dialog.addEventListener('close',restorePanel,{once:true});
    return;
  }
  mount.hidden = !visible;
  const button = workspace.toggle;
  const label = visible ? 'Hide sidebar' : 'Show sidebar';
  button.setAttribute('aria-label',label);
  button.setAttribute('aria-expanded',String(visible));
  sidebarHint();
  showCalls();
  if (visible) measurePanel();
  workspace.place();
  workspace.phone?.showList(visible,isAtOnce);
}

// A phone opens the place where the user was, also the list.
let startsOnList = false;
function restorePanel() {
  showPanel(startsOnList || !overlayMode() && !collapsed,true);
}

function togglePanel() {
  const opening = mount.hidden;
  if (!overlayMode()) collapsed = !opening;
  showPanel(opening);
  if (opening) return onPage() ? focusSection() : focusItem(state.selected);
  if (pageRows) chat().demo.pages.focus();
  else chat().demo.focusDraft();
}

function attachPanel() {
  let narrow;
  workspace.body.prepend(mount);
  if (isPhone) {
    root.append(Object.assign(document.createElement('style'),{textContent:require('phone/list-styles')}));
    zoomPanel(100);
    workspace.startPhone({list:mount,isListOpen:() => !mount.hidden,openList:showPanel,hasRows:onPage,closeRows:closeSections});
  }
  require('shortcuts').watch(sidebarHint);
  new shell.page.ResizeObserver(() => {
    if (!shell.box.clientWidth) return;
    if (narrow !== overlayMode()) {
      narrow = overlayMode();
      workspace.body.parentElement.classList.toggle('narrow',narrow);
      restorePanel();
    } else measurePanel();
  }).observe(shell.box);
  // The second line of a folded chat shows as many helpers as fit.
  new shell.page.ResizeObserver(() => {if (patchFolded()) showAgents()}).observe(list);
  restorePanel();
}
// The buttons and the line of the header keep the scale of the system, as the caption does.
function zoomPanel(percent) {
  zoomed = percent*phoneScale;
  mount.style.zoom = zoomed/100;
  mount.style.setProperty('--caption-scale',100/percent);
  measurePanel();
}

// Leave space for the conversation when docked. The overlay can cover
// the conversation. Preserve the requested width while the window temporarily shrinks.
function panelLimits() {
  const available = shell.box.clientWidth/dragScale();
  const min = Math.min(240,available);
  // Even the overlay leaves the window buttons free.
  const max = isPhone ? available : Math.max(min,available-(overlayMode() ? 160 : 420));
  return {min,max};
}

function measurePanel() {
  if (mount.hidden) return;
  const {min,max} = panelLimits();
  mount.style.maxWidth = max+'px';
  edge.setAttribute('aria-valuemin',min);
  edge.setAttribute('aria-valuemax',max);
  edge.setAttribute('aria-valuenow',mount.offsetWidth);
  workspace.toggle.closest('.titlebar').style.setProperty('--sidebar-width',mount.getBoundingClientRect().width+'px');
}

function setPanelWidth(width) {
  const {min,max} = panelLimits();
  mount.style.width = width == null ? '' : Math.max(min,Math.min(width,max))+'px';
  measurePanel();
}

let resizing;
edge.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0) return;
  edge.setPointerCapture(event.pointerId);
  resizing = {
    start:event.clientX, width:mount.getBoundingClientRect().width, previous:mount.style.width
  };
  edge.classList.add('resizing');
};
edge.onpointermove = event => {
  if (!resizing || !edge.hasPointerCapture(event.pointerId)) return;
  const delta = event.clientX-resizing.start;
  setPanelWidth((resizing.width+delta)/dragScale());
};
edge.onpointercancel = () => {
  if (!resizing) return;
  mount.style.width = resizing.previous;
  measurePanel();
};
edge.onlostpointercapture = () => {
  resizing = null;
  edge.classList.remove('resizing');
};
edge.ondblclick = () => setPanelWidth(null);
edge.onkeydown = event => {
  if (event.key === 'Enter') setPanelWidth(null);
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    const step = event.shiftKey ? 1 : 10;
    setPanelWidth(mount.offsetWidth+(event.key === 'ArrowRight' ? step : -step));
  } else return;
  event.preventDefault();
  event.stopPropagation();
};
