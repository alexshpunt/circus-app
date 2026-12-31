// What a task without parts shows when it unfolds: the start of its description and its steps. The rest is on its page.
const drawSteps = require('tasks/steps');

/** The texts come at the first look. changed(): the height is another one. */
module.exports = ({client,needs,ui}) => (number, changed = () => {}) => {
  const box = Object.assign(document.createElement('div'),{className:'task-peek'}),line = text => Object.assign(document.createElement('p'),{textContent:text});
  // A text that goes on fades out at its end.
  const part = element => {
    const piece = Object.assign(document.createElement('div'),{className:'peek-part'});
    piece.append(element);
    new ResizeObserver(() => piece.classList.toggle('is-cut',piece.scrollHeight > piece.clientHeight + 1)).observe(piece);
    return piece;
  };
  const draw = () => {
    const {description,todo} = client().full(number),parts = [...description.trim() ? [part(needs.markdown(description))] : [],...todo.length ? [part(drawSteps(todo,needs.icon,ui.folds))] : []];
    box.replaceChildren(...parts.length ? parts : [line('It has no description and no steps.')]);
  };
  if (client().full(number)) draw();
  if (!client().isFresh(number)) client().load(number).then(draw,error => box.replaceChildren(line('The text did not come: ' + error.message))).then(changed);
  return box;
};
