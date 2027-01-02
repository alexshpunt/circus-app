function create(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag),properties);
  node.append(...children);
  return node;
}
/** title: says what the press does. */
function button(className, text, title, press) {
  return create('button',{type:'button',className,textContent:text,title,onclick:press});
}
/** markup: an icon of Circus. */
const drawing = markup => document.createRange().createContextualFragment(markup);

/**
 * A row of buttons that change the memory, and the place where a failure shows. add(className, label, title, run): run()
 * resolves when the change is stored. before: the place of a failure from the last drawing, which stays in view.
 * isActing(): a button works now. It is disabled, so it has lost the focus.
 */
function createActions(before) {
  const fault = before ?? create('p',{className:'memory-problem',role:'alert'}),row = create('div',{className:'memory-actions'});
  let isActing = false;
  return {
    fault,row,isActing:() => isActing,
    add(className, label, title, run) {
      const own = button(className,label,title,async () => {
        const buttons = [...row.querySelectorAll('button')];
        fault.textContent = '';
        isActing = true;
        let hasFailed = false;
        for (const one of buttons) one.disabled = true;
        try { await run(); } catch (error) {
          fault.textContent = `Not saved: ${error.message} Try again.`;
          hasFailed = true;
        }
        // Also after success: when the new state does not come, these buttons stay.
        for (const one of buttons) one.disabled = false;
        isActing = false;
        if (hasFailed) own.focus();
      });
      row.append(own);
    }
  };
}

/** A new drawing during a press would take the pressed button away. waits(): a press is there, so draw() runs after it. */
function createPressGuard(root, draw) {
  let isPressed = false,isLate = false;
  root.addEventListener('pointerdown',() => {isPressed = true},true);
  root.addEventListener('click',() => {isPressed = false},true);
  for (const name of ['pointerup','pointercancel']) window.addEventListener(name,() => setTimeout(() => {
    isPressed = false;
    if (isLate) draw();
  }),true);
  return {waits:() => isLate = isPressed,drawn() {isLate = false}};
}

module.exports = {create,button,drawing,createActions,createPressGuard};
