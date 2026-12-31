function keyboardDrag(event) {
  const item = drag?.item || rowItem(event.target);
  if (!drag && (item.parked || staysInPanel(item) || item.type === 'history')) return;
  event.preventDefault();
  event.stopPropagation();
  const status = $('#drag-status');
  if (event.key === 'Escape') return finishDrag(false);
  if (event.code === 'Space' || event.key === 'Enter') {
    if (event.repeat) return;
    if (drag) return finishDrag(true);
    drag = {item,keyboard:true,row:event.target.closest('.row')};
    markSource();
    status.textContent = 'Picked up '+item.name+'. Use arrow keys to target a row, Space to drop or Escape to cancel.';
    return;
  }
  if (!event.key.startsWith('Arrow')) return;
  const rows = [...tree.querySelectorAll('.row')].filter(row => {
    const target = rowItem(row);
    return !target.parked && !staysInPanel(target) && !isHidden(target) && target.type !== 'history' && !ancestors(target).includes(item);
  });
  const index = rows.indexOf(drag.row);
  if (event.key === 'ArrowUp') drag.row = (index < 0 ? rows.at(-1) : rows[index-1]) || drag.row;
  if (event.key === 'ArrowDown') drag.row = rows[index+1] || drag.row;
  drag.row.scrollIntoView({block:'nearest'});
  const target = rowItem(drag.row);
  const edge = event.key === 'ArrowLeft' ? 0 : event.key === 'ArrowRight' ? 1 : .5;
  clearHints();
  drag.target = rowDestination(drag.row,edge);
  const relation = drag.target?.parent === target ? 'Inside' : edge < .5 ? 'Before' : 'After';
  status.textContent = drag.target ? relation+' '+target.name : 'Original position';
}
