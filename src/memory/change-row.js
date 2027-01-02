// The row in an answer for a change of an agent that the user can take back, such as a record of the memory or the instructions
// of a project. It looks like the row of a step.
const {create,button,createActions} = require('memory/dom');
const {chevron} = require('chevron');

/**
 * Returns draw(box, change). Without a change the box gets empty.
 * change: {id, time, step, steps, names, about, key, fill, undoTitle, undo, changedAgain, show}. step: the change, one of `steps`,
 * all changes of the same thing, the newest first. names: what the agent did, and what it is after the user took it back.
 * about: on which thing. key: what else the row shows. fill(content): draws the difference. undo(): takes the newest change back.
 * changedAgain: what the row says in place of Undo after a later change. show: {label, title, run}, the way to the thing.
 */
module.exports = function createChangeRows({esc}) {
  // What the user opened stays open when the chat is drawn again: {id: isOpen}.
  const opened = new Map();
  return function draw(box, change) {
    if (!change) return void (box.childElementCount && box.replaceChildren());
    const {id,time,step,steps,names,about,fill,undoTitle,undo,changedAgain,show} = change,newer = steps.slice(0,steps.indexOf(step));
    // Only the button of this row was pressed after the change: each press takes it back or brings it back.
    const isOpen = newer.every(({what}) => what === 'undone'),isTaken = isOpen && newer.length % 2 === 1,key = JSON.stringify([steps[0].version,step,change.key]);
    if (box.key === key) return;
    const actions = createActions(box.fault),hadFocus = box.isActing?.() || box.contains(document.activeElement);
    box.key = key;
    box.fault = actions.fault;
    box.isActing = actions.isActing;
    box.classList.add('change-row');
    box.innerHTML = `<details class="call notice-row"><summary><time>${esc(new Date(time).toTimeString().slice(0,8))}</time><strong>${names[isTaken ? 1 : 0]}</strong>${chevron()}
      <span class="argument">${esc(about)}</span></summary><div class="call-content notice-text"></div></details>`;
    const details = box.firstElementChild,content = details.querySelector('.call-content');
    details.open = !!opened.get(id);
    details.addEventListener('toggle',() => {if (details.isConnected) opened.set(id,details.open)});
    fill(content);
    if (isOpen && !isTaken) actions.add('minibtn','Undo',undoTitle,undo);
    else if (isTaken) actions.add('minibtn','Do it again','Bring back what the agent did',undo);
    else content.append(create('p',{textContent:changedAgain}));
    actions.row.append(button('minibtn',show.label,show.title,show.run));
    content.append(actions.fault,actions.row);
    if (hadFocus) (details.open ? actions.row.querySelector('button') : details.querySelector('summary')).focus();
  };
};
