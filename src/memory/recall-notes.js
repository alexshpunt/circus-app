// A row in the answer that tells which records the agent got for the message of the user, or why it got none.
const {create,button} = require('memory/dom');
const {chevron} = require('chevron');

const TYPE = 'memory_recall';

/** entries: createAnswerEntries() of the chat. show(number): opens the record in the tab. openSettings(): the page of the memory. */
module.exports = function createRecallNotes({entries,show,openSettings,esc}) {
  function draw(box, {time,data:{records = [],failed,isLate}}) {
    if (box.childElementCount) return;
    const names = records.map(({name}) => name).join(' · ');
    box.classList.add('memory-note');
    box.innerHTML = `<details class="call notice-row"><summary><time>${esc(new Date(time).toTimeString().slice(0,8))}</time><strong>${failed ? 'No records' : isLate ? 'Records came too late' : 'From the memory'}</strong>${chevron()}
      <span class="argument">${esc(failed ?? names)}</span></summary><div class="call-content notice-text"></div></details>`;
    const content = box.querySelector('.call-content');
    if (failed) content.append(create('p',{textContent:`The search in the memory failed: ${failed}. The agent worked on your message without records.`}),
      create('div',{className:'memory-actions'},button('minibtn','Open Settings','The model that picks the records',openSettings)));
    else content.append(create('p',{textContent:isLate ? 'The agent was ready before the search found these records, so it did not get them:' : 'The agent got the names and summaries of these records for your message:'}),
      create('ul',{className:'memory-got'},...records.map(({number,name}) => create('li',{},button('memory-link',name,'Open the record in the side panel',() => show(number))))));
  }
  entries.add({extension:{name:TYPE}},TYPE,draw);
};
