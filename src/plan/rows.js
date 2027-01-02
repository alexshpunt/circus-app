// The plans of the agent above the message field, each in a row of its own. The row has the step that runs, a bar and the
// count of the finished steps. It opens and shows the open steps below one line for
// the finished ones, or the text of a plan in Markdown. On its right is the task.
const {createFieldRow} = require('field-row');
const progressOf = require('plan/progress');
const done = require('plan/done');
const css = done.css + `
#plans {container-type:inline-size}
.plan-bar {width:64px;height:5px;border-radius:3px;overflow:hidden;background:var(--quiet-fill);box-shadow:var(--quiet-edge)}
.plan-bar i {display:block;height:100%;border-radius:3px;background:var(--progress);transition:width .25s}
#plans .field-row-end>small {font-variant-numeric:tabular-nums}
.plan-task {display:inline-flex;align-items:center;gap:6px;min-width:0;max-width:42cqi;height:26px;margin-left:4px;padding:0 8px;color:var(--text)}
/* The spans of a row grow, and those of this button do not. */
#plans .plan-task>* {flex:none;white-space:nowrap}
.plan-task>.ico,.plan-task>.ico>* {display:block;width:16px;height:16px}
.plan-task>small,#plans .plan-here {color:var(--ink-secondary)}
#plans .plan-task>.plan-task-title {flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}
.plan-task:focus-visible {outline:1px solid var(--focus,var(--accent));outline-offset:-1px}
#plans .plan-here {margin-left:8px}
/* The step needs the room. The tooltip has the title. */
@container (max-width:560px) {#plans .plan-task>.plan-task-title {display:none}}
@container (max-width:420px) {.plan-bar {display:none}}
.plan-steps {list-style:none;margin:0;padding:0}
.plan-steps>li {display:grid;grid-template-columns:16px minmax(0,1fr);gap:10px;padding:3px 0}
.steps-done>summary {gap:10px;padding:3px 0}
.plan-state,.plan-state .ico {display:grid;place-items:center}
.plan-state {height:19px}
.plan-state svg {display:block;width:14px;height:14px}
.plan-steps>:is(.step-done,.step-off) {color:var(--ink-secondary)}
.plan-steps>.step-off .md {text-decoration:line-through}
.plan-steps>.step-now {font-weight:var(--strong,600)}
#plans .md>:first-child {margin-top:0}
#plans .md>:last-child {margin-bottom:0}
#plans .md {margin:0;padding:0;font:var(--font-body);color:inherit}
#plans .step-now .md {font-weight:var(--strong,600)}
@media (prefers-reduced-motion:no-preference) {
  .plans-move .plan-steps>.step-now svg {animation:plan-now 1.4s ease-in-out infinite}
}
@media (prefers-reduced-motion:reduce) {.plan-bar i {transition:none}}
@keyframes plan-now {50% {opacity:.35}}
`;

const STATES = {completed:['done','Done'],in_progress:['stepNow','In progress'],pending:['stepNext','Not started'],cancelled:['stepOff','Cancelled']};
const stateOf = ({status}) => STATES[status] ?? STATES.pending;
const isDone = ({status}) => status === 'completed';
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
    const bar = end.querySelector('i'),count = end.querySelector('small');
    const createList = () => ({list:Object.assign(document.createElement('ol'),{className:'plan-steps'}),drawn:[]});
    const finished = createList(),open = createList(),fold = done.createDone({icon:icon('done')});
    let words,note = '';
    fold.element.append(finished.list);
    row.content.append(fold.element,open.list);
    // A long plan opens at the step that runs.
    row.element.addEventListener('toggle',() => {
      const now = open.list.querySelector('.step-now');
      if (!row.element.open || !now) return;
      const box = row.content.getBoundingClientRect(),place = now.getBoundingClientRect();
      if (place.bottom > box.bottom) row.content.scrollTop += place.top - box.top - (box.height - place.height) / 2;
    });
    function drawStep({list,drawn}, entry, at) {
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
    function drawSteps(place, entries) {
      entries.forEach((entry, at) => drawStep(place,entry,at));
      while (place.list.children.length > entries.length) place.list.lastChild.remove();
      place.drawn.length = entries.length;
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
      fold.show(done);
      drawSteps(finished,entries.filter(isDone));
      drawSteps(open,entries.filter(entry => !isDone(entry)));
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

  /** The row of a task without steps. */
  const createEmpty = row => ({name,note}) => row.show({icon:icon('stepNext'),name,note});
  /** The task of the steps, or that they have none. The button opens it. */
  function createPlace(row) {
    const button = Object.assign(document.createElement('button'),{type:'button',className:'minibtn plan-task'});
    const here = Object.assign(document.createElement('small'),{className:'plan-here',textContent:'Only this chat',title:'These steps belong only to this chat, and to no task'});
    let drawn;
    return {button,show({task,isOnlyHere}) {
      if (!isOnlyHere || task) here.remove();
      else row.end.append(here);
      if (!task) return void button.remove();
      const {number,title,owner,open} = task,key = JSON.stringify([number,title,owner]);
      button.onclick = open;
      if (drawn !== key) {
        drawn = key;
        button.innerHTML = `<span class="ico" aria-hidden="true">${icon('task')}</span>${owner === undefined ? '' : '<small>Owner’s</small>'}<span></span><span class="plan-task-title"></span>`;
        button.lastChild.textContent = title;
        button.lastChild.previousSibling.textContent = number;
        button.title = `Open the task of ${owner === undefined ? 'this chat' : owner + ', which this chat helps'}: ${number} ${title}`;
        button.setAttribute('aria-label',button.title);
      }
      if (!button.isConnected) row.end.append(button);
    }};
  }
  const KINDS = {items:createSteps,markdown:createText,empty:createEmpty};
  const kindOf = ({type,entries}) => type === 'items' && !entries.length ? 'empty' : type;

  return {
    /**
     * plans: see real/plans.js. isWorking: the agent works, so the step that runs moves. A plan can also have {task, isOnlyHere, note}:
     * the task as {number, title, owner, open()}, or that it belongs to no task, and the words of a plan without steps.
     */
    paint(plans, isWorking) {
      element.classList.toggle('plans-move',isWorking);
      const ids = new Set(plans.map(({planId}) => planId));
      for (const [id,{row}] of rows) if (!ids.has(id)) { row.element.remove(); rows.delete(id); }
      plans.forEach((plan, at) => {
        let known = rows.get(plan.planId);
        const kind = kindOf(plan),hadFocus = known && known.place.button === document.activeElement;
        // The agent can change steps into a text, and the first step can come.
        if (known?.kind !== kind) {
          known?.row.element.remove();
          const row = createFieldRow({opens:kind !== 'empty'});
          known = {row,kind,update:KINDS[kind](row),place:createPlace(row)};
          rows.set(plan.planId,known);
        }
        known.update(plan);
        known.place.show(plan);
        if (element.children[at] !== known.row.element) element.insertBefore(known.row.element,element.children[at] ?? null);
        if (hadFocus) known.place.button.focus({preventScroll:true});
      });
    }
  };
};
