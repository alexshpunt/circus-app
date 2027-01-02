// A row in the answer for each record that the agent stored, corrected, moved or deleted. It looks like the row of a step, and
// it can take the change back.
const {create} = require('memory/dom'),createChangeRows = require('memory/change-row');

const TYPE = 'memory';
// What the agent did, and what it is after the user took it back.
const NAMES = {added:['Remembered','Not remembered'],corrected:['Corrected','Not corrected'],moved:['Moved','Not moved'],deleted:['Forgotten','Not forgotten'],undone:['Taken back','Not taken back']};

/**
 * entries: createAnswerEntries() of the chat. show(number): opens the record in the tab. Returns {update(), showHere(number)}, where
 * showHere() brings the last row about this record into sight, or gives false if there is none.
 */
module.exports = function createMemoryNotes({entries,client,places,show,esc,showPlace}) {
  const drawRow = createChangeRows({esc});
  function draw(box, {time,data:{number,version}}) {
    const steps = client().stepsOf(number),step = steps.find(step => step.version === version),record = step && client().get(number);
    if (!record) return drawRow(box);
    const path = places.pathOf(step.now.catalog),{summary,text} = step.now,was = step.before?.summary;
    box.dataset.memory = number;
    drawRow(box,{
      id:number + '-' + version,time,step,steps,names:NAMES[step.what],about:path + ' · ' + summary,key:path,
      fill(content) {
        content.append(create('p',{textContent:summary}));
        if (was && was !== summary) content.append(create('p',{textContent:'Before: ' + was}));
        else if (text) content.append(create('p',{textContent:text.replace(/\*\*/g,'').split('\n')[0]}));
      },
      undoTitle:step.what === 'added' ? 'No agent finds this record any more' : 'Bring back what was there before',changedAgain:'The record changed again after this.',
      undo:() => client().undo(record),
      show:{label:'Show in Memory',title:'Open the record in the side panel',run:() => show(number)}
    });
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
