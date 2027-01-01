// A question next to the row that it is about. The user can turn off each kind of question, but not one about work in progress
// that would end.
let confirming;
// Unlike confirmations for this list, crash reports apply to all windows, including new ones.
const [reportOffers,setReportOffers] = createLook('circus.feedback',['on','off']);
const asks = key => key === 'feedback' ? reportOffers() === 'on' : !state.answered[key];
function setAsks(key, value) {
  if (key === 'feedback') return setReportOffers(value ? 'on' : 'off');
  state.answered[key] = !value;
}
function closeConfirm(back) {
  if (!confirming) return;
  const {box,item} = confirming;
  confirming = null;
  box.remove();
  if (back) focusItem(item);
}
function placeAtRow(box, item) {
  const row = tree.querySelector(`.row[data-id="${item.id}"]`),scale = dragScale();
  const area = nav.getBoundingClientRect(),place = row.getBoundingClientRect();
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
  nav.append(box);
  placeAtRow(box,item);
  confirming = {box,item,key,run};
  box.querySelector('[data-no]').focus();
}
root.addEventListener('click',event => {
  if (!confirming?.box.contains(event.target)) return;
  const {box,key,run} = confirming;
  if (event.target.closest('[data-yes]')) {
    if (box.querySelector('input')?.checked) setAsks(key,false);
    closeConfirm();
    run();
  } else if (event.target.closest('[data-no]')) closeConfirm(true);
});
root.addEventListener('focusout',event => {
  if (confirming?.box.contains(event.target) && !confirming.box.contains(event.relatedTarget)) closeConfirm();
});
root.addEventListener('keydown',event => {
  if (event.key !== 'Escape' || !confirming) return;
  event.stopImmediatePropagation();
  event.preventDefault();
  closeConfirm(true);
});
