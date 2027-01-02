// A question next to the row that it is about. The user can turn off each kind of question, but not one about work in progress
// that would end.
const sheet = require('phone/sheet');
let confirming;
// Unlike confirmations for this list, crash reports apply to all windows, including new ones.
const [reportOffers,setReportOffers] = createLook('circus.feedback',['on','off']);
const asks = key => key === 'feedback' ? reportOffers() === 'on' : !state.answered[key];
function setAsks(key, value) {
  if (key === 'feedback') return setReportOffers(value ? 'on' : 'off');
  state.answered[key] = !value;
}
// A card stands in the sidebar next to the row of its thing. From the menu of a tab it stands below that tab, also
// without a sidebar: then cardTab is set.
let cardTab,tabCards;
/** Runs a row of the menu of a tab. A card that it opens stands at this tab. */
function atTab(tab, run) {
  const before = cardTab;
  cardTab = tab;
  try { return run(); } finally { cardTab = before; }
}
// The cards of the tabs lie over the window, with the styles of the sidebar.
function tabLayer() {
  if (tabCards) return tabCards;
  const host = document.createElement('div');
  host.className = 'tab-cards';
  host.style.cssText = 'position:absolute;inset:0;z-index:20;pointer-events:none';
  const shadow = host.attachShadow({mode:'open'});
  shadow.innerHTML = [...root.querySelectorAll('style')].map(style => style.outerHTML).join('') + '<div></div>';
  tabCards = shadow.lastElementChild;
  tabCards.style.cssText = 'position:absolute;inset:0';
  workspace.body.append(host);
  listenToConfirm(shadow);
  return tabCards;
}
function standCard(box, item) {
  box.tab = cardTab;
  if (box.tab) box.style.pointerEvents = 'auto';
  (box.tab ? tabLayer() : nav).append(box);
  placeAtRow(box,item);
  // Keeps the change or the answer No, as a press beside the card does.
  sheet.open(box,() => piece?.box === box ? closePiece(true) : closeConfirm(true));
}
// The focus goes back to where the card came from.
const focusBack = (box, item) => box.tab ? box.tab.querySelector('[role=tab]').focus() : focusItem(item);
function closeConfirm(back) {
  if (!confirming) return;
  const {box,item} = confirming;
  confirming = null;
  sheet.close(box);
  box.remove();
  if (back) focusBack(box,item);
}
function placeAtRow(box, item) {
  if (isPhone) return;
  const row = box.tab ?? tree.querySelector(`.row[data-id="${item.id}"]`),scale = box.tab ? 1 : dragScale();
  const area = box.parentElement.getBoundingClientRect(),place = row.getBoundingClientRect();
  const left = Math.min((place.left - area.left) / scale,area.width / scale - box.offsetWidth - 8);
  const below = (place.bottom - area.top) / scale + 4;
  const above = (place.top - area.top) / scale - box.offsetHeight - 4;
  const lowest = area.height / scale - box.offsetHeight - 8;
  box.style.left = Math.max(8,left)+'px';
  // A high card can fit neither below nor above its row. Then it covers the row, but stays in the window.
  box.style.top = Math.max(8,below <= lowest ? below : above >= 8 ? above : lowest)+'px';
}
/** key: the kind of question. Without it the question always comes. text: HTML. run: what a yes does. */
function ask({item,key,label,text,yes,run}) {
  closeConfirm();
  if (key && !asks(key)) return run();
  const box = document.createElement('div');
  box.className = 'confirm';
  // A press on the text keeps the focus in the question.
  box.tabIndex = -1;
  box.setAttribute('role','dialog');
  box.setAttribute('aria-label',label);
  box.innerHTML = `<p>${text}</p>${key ? '<label><input type="checkbox">Don’t ask again</label>' : ''}
    <div><button data-no>Cancel</button><button data-yes>${yes}</button></div>`;
  standCard(box,item);
  confirming = {box,item,key,run};
  box.querySelector('[data-no]').focus();
}
function listenToConfirm(host) {
  host.addEventListener('click',event => {
    if (!confirming?.box.contains(event.target)) return;
    const {box,key,run} = confirming;
    if (event.target.closest('[data-yes]')) {
      if (box.querySelector('input')?.checked) setAsks(key,false);
      closeConfirm();
      // A question that comes again, about new work, stands at the same place.
      atTab(box.tab,run);
    } else if (event.target.closest('[data-no]')) closeConfirm(true);
  });
  host.addEventListener('focusout',event => {
    if (confirming?.box.contains(event.target) && !confirming.box.contains(event.relatedTarget)) closeConfirm();
  });
  host.addEventListener('keydown',event => {
    if (event.key !== 'Escape' || !confirming) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    closeConfirm(true);
  });
}
listenToConfirm(root);
