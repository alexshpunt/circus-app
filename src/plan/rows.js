// The plans of the agent above the message field, each in a row of its own. The row has the step that runs, a bar and the
// count of the finished steps. It opens and shows all steps, or the text of a plan in Markdown.
const {createFieldRow} = require('field-row');
const progressOf = require('plan/progress');
const css = `
.plan-bar {width:64px;height:5px;border-radius:3px;overflow:hidden;background:var(--quiet-fill);box-shadow:var(--quiet-edge)}
.plan-bar i {display:block;height:100%;border-radius:3px;background:#22918b;transition:width .25s}
#plans .field-row-end>small {font-variant-numeric:tabular-nums}
.plan-steps {list-style:none;margin:0;padding:0}
.plan-steps>li {display:grid;grid-template-columns:16px minmax(0,1fr);gap:10px;padding:3px 0}
.plan-state,.plan-state .ico {display:grid;place-items:center}
.plan-state {height:19px}
.plan-state svg {display:block;width:14px;height:14px}
.plan-steps>:is(.step-done,.step-off) {color:var(--ink-secondary)}
.plan-steps>.step-off .md {text-decoration:line-through}
.plan-steps>.step-now {font-weight:600}
#plans .md>:first-child {margin-top:0}
#plans .md>:last-child {margin-bottom:0}
#plans .md {margin:0;padding:0;font:var(--font-body);color:inherit}
#plans .step-now .md {font-weight:600}
@media (prefers-reduced-motion:no-preference) {
  .plans-move .plan-steps>.step-now svg {animation:plan-now 1.4s ease-in-out infinite}
}
@media (prefers-reduced-motion:reduce) {.plan-bar i {transition:none}}
@keyframes plan-now {50% {opacity:.35}}
`;

const STATES = {completed:['done','Done'],in_progress:['stepNow','In progress'],pending:['stepNext','Not started'],cancelled:['stepOff','Cancelled']};
const stateOf = ({status}) => STATES[status] ?? STATES.pending;
// The name of a text is its first line, if that is a heading or bold.
const TITLE = /^\s*(?:#{1,6}\s+(.+?)\s*#*|(\*\*|__)(.+?)\2:?)\s*(?:\n|$)/;

/** element: the place of the rows. icon(name): the HTML of a color icon. draw(text): an element with a text of the agent, see embeds/answer.js. */
module.exports = function createPlanRows({element,icon,draw}) {
  document.head.append(Object.assign(document.createElement('style'),{textContent:css}));
  const rows = new Map();
  const plain = text => draw(text).textContent.replace(/\s+/g,' ').trim();

  function createSteps(row) {
    const end = row.end;
    end.innerHTML = '<span class="plan-bar"><i></i></span><small></small>';
    const bar = end.querySelector('i'),count = end.querySelector('small'),list = Object.assign(document.createElement('ol'),{className:'plan-steps'});
    const drawn = [];
    let words,note = '';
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
    return ({entries,name = 'Plan'}) => {
      const {total,done,current,isFinished} = progressOf({entries});
      // Most messages change only a state, and the text is not drawn again for them.
      if (words !== current?.content) {
        words = current?.content;
        note = current ? plain(words) : '';
      }
      row.show({icon:icon(isFinished ? 'done' : stateOf(current)[0]),name:isFinished ? name + ' finished' : name,note});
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
      element.classList.toggle('plans-move',isWorking);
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
