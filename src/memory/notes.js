// A row in the answer for each record that the agent stored, corrected, moved or deleted. It looks like the row of a step, and
// it can take the change back.
const {create,button,createActions} = require('memory/dom');
const {chevron} = require('chevron');

const TYPE = 'memory';
// What the agent did, and what it is after the user took it back.
const NAMES = {added:['Remembered','Not remembered'],corrected:['Corrected','Not corrected'],moved:['Moved','Not moved'],deleted:['Forgotten','Not forgotten'],undone:['Taken back','Not taken back']};

/**
 * entries: createAnswerEntries() of the chat. show(number): opens the record in the tab. Returns {update(), showHere(number)}, where
 * showHere() brings the last row about this record into sight, or gives false if there is none.
 */
module.exports = function createMemoryNotes({entries,client,places,show,esc,showPlace}) {
  // What the user opened stays open when the chat is drawn again: {row: isOpen}.
  const opened = new Map();
  function draw(box, {time,data:{number,version}}) {
    const step = client().stepsOf(number).find(step => step.version === version),record = step && client().get(number);
    if (!record) return void (box.childElementCount && box.replaceChildren());
    const steps = client().stepsOf(number),newer = steps.slice(0,steps.indexOf(step));
    // Only the button of this row was pressed after the change: each press takes it back or brings it back.
    const isOpen = newer.every(({what}) => what === 'undone'),isTaken = isOpen && newer.length % 2 === 1,path = places.pathOf(step.now.catalog),key = JSON.stringify([record.version,step,path]);
    if (box.key === key) return;
    const id = number + '-' + version,actions = createActions(box.fault),{summary,text} = step.now,was = step.before?.summary;
    const hadFocus = box.isActing?.() || box.contains(document.activeElement);
    box.key = key;
    box.fault = actions.fault;
    box.isActing = actions.isActing;
    box.dataset.memory = number;
    box.classList.add('memory-note');
    box.innerHTML = `<details class="call notice-row"><summary><time>${esc(new Date(time).toTimeString().slice(0,8))}</time><strong>${NAMES[step.what][isTaken ? 1 : 0]}</strong>${chevron()}
      <span class="argument">${esc(path)} · ${esc(summary)}</span></summary><div class="call-content notice-text"><p>${esc(summary)}</p></div></details>`;
    const details = box.firstElementChild,content = details.querySelector('.call-content');
    details.open = !!opened.get(id);
    details.addEventListener('toggle',() => {if (details.isConnected) opened.set(id,details.open)});
    if (was && was !== summary) content.append(create('p',{textContent:'Before: ' + was}));
    else if (text) content.append(create('p',{textContent:text.replace(/\*\*/g,'').split('\n')[0]}));
    if (isOpen && !isTaken) actions.add('minibtn','Undo',step.what === 'added' ? 'No agent finds this record any more' : 'Bring back what was there before',() => client().undo(record));
    else if (isTaken) actions.add('minibtn','Do it again','Bring back what the agent did',() => client().undo(record));
    else content.append(create('p',{textContent:'The record changed again after this.'}));
    actions.row.append(button('minibtn','Show in Memory','Open the record in the side panel',() => show(number)));
    content.append(actions.fault,actions.row);
    if (hadFocus) (details.open ? actions.row.querySelector('button') : details.querySelector('summary')).focus();
  }
  const {update} = entries.add({extension:{name:TYPE}},TYPE,draw);
  return {
    update,
    showHere(number) {
      const place = [...document.querySelectorAll(`[data-memory="${number}"]`)].at(-1);
      if (place) showPlace(place);
      return !!place;
    }
  };
};
