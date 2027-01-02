// A text that the user selects in a terminal goes to the clipboard at once, as in the terminals of Linux.

/** run(text): the user finished a selection with the mouse. host: the element of the engine. signal: ends it. */
module.exports = function onSelected({host,engine,signal,run}) {
  let before,isHeld = false,isNew = false;
  host.addEventListener('pointerdown',({button,pointerType}) => {
    if (button || pointerType === 'touch') return;
    isHeld = true;
    isNew = false;
    before = engine.getSelectionText();
  },{capture:true,signal});
  // The same words again count too, but not a press that only leaves an older selection as it is.
  document.addEventListener('selectionchange',() => { isNew = true; },{signal});
  // Read it at once: right after this event the engine takes the focus, and for a moment nothing is selected.
  function check() {
    const text = engine.getSelectionText();
    if (text?.trim() && (isNew || text !== before)) run(text);
  }
  window.addEventListener('pointerup',() => {
    if (isHeld) check();
    isHeld = false;
  },{capture:true,signal});
  // The engine selects a word or a line on its own with this event.
  host.addEventListener('click',({detail}) => { if (detail > 1) check(); },{signal});
};
