// The steps of a to-do. The agent changes them, and the user only looks.
const ownColors = require('own-colors');
const {createDone} = require('plan/done');
const {STEPS} = require('tasks/words');

/** folds: the folds of the tab. The finished steps are one line, and it stays open after a change. */
module.exports = function drawSteps(steps, icon, folds) {
  const listOf = some => {
    const list = Object.assign(document.createElement('ol'),{className:'task-steps'});
    list.append(...some.map(({state,text}) => {
      const row = document.createElement('li'),[look,name] = STEPS[state];
      row.className = 'is-' + state;
      row.innerHTML = `<span class="task-sign" role="img" aria-label="${name}" title="${name}">${ownColors(icon(look))}</span><span></span>`;
      row.lastChild.textContent = text;
      return row;
    }));
    return list;
  };
  const box = Object.assign(document.createElement('div'),{className:'task-steps-box'});
  const {done = [],open = []} = Object.groupBy(steps,({state}) => state === 'done' ? 'done' : 'open');
  if (done.length) {
    const fold = createDone({icon:icon('done'),open:folds.get('steps-done') ?? false,toggled:isOpen => folds.set('steps-done',isOpen)});
    fold.show(done.length);
    fold.element.append(listOf(done));
    box.append(fold.element);
  }
  if (open.length) box.append(listOf(open));
  return box;
};
