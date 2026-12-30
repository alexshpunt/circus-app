// The plans of the agent above the message field, each in a row of its own. The row has the step that runs, a bar and the
// count of the finished steps. It opens and shows all steps, or the text of a plan in Markdown.
const {createFieldRow} = require('field-row');
const progressOf = require('plan/progress');

const STATES = {completed:['done','Done'],in_progress:['stepNow','In progress'],pending:['stepNext','Not started'],cancelled:['stepOff','Cancelled']};
const stateOf = ({status}) => STATES[status] ?? STATES.pending;
// The name of a text is its first line, if that is a heading or bold.
const TITLE = /^\s*(?:#{1,6}\s+(.+?)\s*#*|(\*\*|__)(.+?)\2:?)\s*(?:\n|$)/;

/** element: the place of the rows. icon(name): the HTML of a color icon. draw(text): an element with a text of the agent, see embeds/answer.js. */
module.exports = function createPlanRows({element,icon,draw}) {
  const rows = new Map();
  const plain = text => draw(text).textContent.replace(/\s+/g,' ').trim();

  function createSteps(row) {
    const end = row.end;
    end.innerHTML = '<span class="plan-bar"><i></i></span><small></small>';
    const bar = end.querySelector('i'),count = end.querySelector('small'),list = Object.assign(document.createElement('ol'),{className:'plan-steps'});
    const drawn = [];
    let words,note;
    row.content.append(list);
    // A long plan opens at the step that runs.
    row.element.addEventListener('toggle',() => {
      const now = list.querySelector('.step-now');
      if (!row.element.open || !now) return;
      const box = row.content.getBoundingClientRect(),place = now.getBoundingClientRect();
      if (place.bottom > box.bottom) row.content.scrollTop += place.top - box.top - (box.height - place.height) / 2;
    });
    function drawStep(entry, at) {
      const [name,title] = stateOf(entry),key = title + entry.content;
      if (drawn[at] === key) return;
      drawn[at] = key;
      const step = document.createElement('li');
      step.className = {done:'step-done',stepNow:'step-now',stepOff:'step-off'}[name] ?? '';
      step.innerHTML = `<span class="plan-state" role="img" aria-label="${title}" title="${title}">${require('own-colors')(icon(name))}</span>`;
      step.append(draw(entry.content));
      if (list.children[at]) list.children[at].replaceWith(step);
      else list.append(step);
    }
    return ({entries}) => {
      const {total,done,current,isFinished} = progressOf({entries});
      if (words !== current?.content) note = current && plain(words = current.content);
      if (isFinished) words = note = undefined;
      row.show({icon:icon(isFinished ? 'done' : stateOf(current)[0]),name:isFinished ? 'Plan finished' : 'Plan',note});
      bar.style.width = 100 * done / total + '%';
      count.textContent = `${done} of ${total}`;
      entries.forEach(drawStep);
      while (list.children.length > total) list.lastChild.remove();
      drawn.length = total;
    };
  }
  function createText(row) {
    let shown;
    return ({content}) => {
      if (shown === content) return;
      shown = content;
      const [,heading,,bold] = content.match(TITLE) ?? [],title = heading ?? bold;
      row.show({icon:icon('file'),name:title ? plain(title) : 'Plan',note:'Text of the agent'});
      row.content.replaceChildren(draw(content));
    };
  }

  return {
    /** plans: see real/plans.js. isWorking: the agent works, so the step that runs moves. */
    paint(plans, isWorking) {
      element.classList.toggle('working',isWorking);
      const ids = new Set(plans.map(({planId}) => planId));
      for (const [id,{row}] of rows) if (!ids.has(id)) { row.element.remove(); rows.delete(id); }
      plans.forEach((plan, at) => {
        let known = rows.get(plan.planId);
        // The agent can change steps into a text.
        if (known?.type !== plan.type) {
          known?.row.element.remove();
          const row = createFieldRow();
          known = {row,type:plan.type,update:(plan.type === 'items' ? createSteps : createText)(row)};
          rows.set(plan.planId,known);
        }
        known.update(plan);
        if (element.children[at] !== known.row.element) element.insertBefore(known.row.element,element.children[at] ?? null);
      });
    }
  };
};
