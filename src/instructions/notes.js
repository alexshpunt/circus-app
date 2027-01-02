// A row in the answer for each change of the instructions that the agent made. It shows the difference and can take it back.
const {GLOBAL} = require('instructions/client'),createChangeRows = require('memory/change-row');

const TYPE = 'instructions';
const NAMES = {changed:['Changed the instructions','Instructions not changed'],undone:['Took back a change of the instructions','Change of the instructions is back']};

/**
 * entries: createAnswerEntries() of the chat. nameOf(place): the name of the project, or nothing if it is gone.
 * show(place): opens the text in the settings.
 */
module.exports = function createInstructionNotes({entries,client,nameOf,show,esc,diffHtml}) {
  const drawRow = createChangeRows({esc});
  const {update} = entries.add({extension:{name:TYPE}},TYPE,(box, {time,data:{place,version}}) => {
    const steps = client.stepsOf(place) ?? [],step = steps.find(step => step.version === version),name = place === GLOBAL ? 'All projects' : nameOf(place);
    drawRow(box,step && name && {
      id:place + ' ' + version,time,step,steps,names:NAMES[step.what],about:name,key:name,
      fill(content) {content.innerHTML = diffHtml({path:'instructions.md',before:step.before,after:step.text})},
      undoTitle:'Bring back the text from before',changedAgain:'The instructions changed again after this.',
      undo:() => client.undo(place,steps[0].version),
      show:{label:'Show in Settings',title:'Open the instructions in the settings',run:() => show(place)}
    });
  });
  client.subscribe(update);
  // The chat comes before the list, and the names of the projects are in the list.
  return {moved:update};
};
