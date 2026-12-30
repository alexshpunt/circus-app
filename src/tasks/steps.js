// The steps of a to-do. The agent changes them, and the user only looks.
const ownColors = require('own-colors');
const {STEPS} = require('tasks/words');

module.exports = function drawSteps(steps, icon) {
  const list = Object.assign(document.createElement('ol'),{className:'task-steps'});
  list.append(...steps.map(({state,text}) => {
    const row = document.createElement('li'),[look,name] = STEPS[state];
    row.className = 'is-' + state;
    row.innerHTML = `<span class="task-sign" role="img" aria-label="${name}" title="${name}">${ownColors(icon(look))}</span><span></span>`;
    row.lastChild.textContent = text;
    return row;
  }));
  return list;
};
