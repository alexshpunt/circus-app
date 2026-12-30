// The step with the subagents that the agent started, and the links to them in other steps. A press opens the work of one.
const {harnessIcon} = require('agents/icon');
const {chevron} = require('chevron');
const {isRunning,nameOf} = require('real/subagents');

const esc = text => String(text).replace(/[&<>"]/g,sign => `&#${sign.charCodeAt()};`);
// The row has one line, and a task can have many.
const START = 300,MOST_LINKS = 2;
const startOf = text => text.slice(0,START).replace(/[#*`]+/g,'').replace(/\s+/g,' ').trim();
const WORDS = {asks:'asks you',failed:'failed',stopped:'stopped'};

/** What the head of the step says about all of them. Nothing about those whose end nobody told. */
function summaryOf(children) {
  const count = state => children.filter(child => child.state === state).length,running = children.filter(isRunning).length;
  const only = children.length === 1,say = (number, word) => number ? only ? word : number + ' ' + word : '';
  if (running) return [say(running - count('asks'),'working'),say(count('asks'),'waiting for you')].filter(Boolean).join(', ');
  if (count('done') === children.length) return only ? 'finished' : 'all finished';
  return [say(count('done'),'finished'),say(count('failed'),'failed'),say(count('stopped'),'stopped')].filter(Boolean).join(', ');
}
/** The state and the time of one: "failed · 52s". duration(ms): the time as text. */
function stateText(child, spent, duration) {
  return [WORDS[child.state],spent !== undefined && duration(spent)].filter(Boolean).join(' · ');
}

/** agent(): the ID of the agent of the chat, for the icon. store(): see real/subagents. duration(ms): text. once: see patch.js. */
module.exports = function createList({agent,store,duration,once,buttons}) {
  const stateOf = child => stateText(child,store().spent(child),duration);
  const titleOf = child => 'Read the work of ' + nameOf(child);
  function rowHtml(child) {
    const {id,state,task,description} = child;
    return `<button type="button" class="subagent ${state === 'failed' ? 'failed' : ''}" data-subagent="${esc(id)}" title="${esc(titleOf(child))}">
      <span class="sender">${harnessIcon(agent())}</span><strong>${esc(nameOf(child))}</strong><span class="task">${esc(startOf(task ?? description ?? ''))}</span>
      <time data-subagent-state="${esc(id)}">${esc(stateOf(child))}</time>${chevron('right')}</button>`;
  }
  const rowsHtml = children => `<div class="subagent-list">${children.map(rowHtml).join('')}</div>`;
  const known = call => (call.sessions ?? []).map(id => store()?.get(id)).filter(Boolean);
  return {
    stateOf,
    /** id: of the element. turn, index: the place of the step. */
    stepHtml(step, {id,turn,index,side,open}) {
      const {subagents} = step,[{words,path}] = step.actions,isBad = subagents.every(({state}) => state === 'failed');
      return once(id,`<details class="call subagents ${isBad ? 'failed' : ''}" id="${id}" data-t="${turn}" data-j="${index}" ${open ? 'open' : ''}><summary title="${esc(step.t)} · Subagents">
        <time>${esc(step.t)}</time><strong>${esc(`${words[0]} ${path}`)}</strong>${chevron()}<span class="argument">${esc(summaryOf(subagents))}</span>
        <div class="call-actions">${buttons(side)}</div></summary><div class="call-content">${rowsHtml(subagents)}</div></details>`);
    },
    /** The links in the row of another step that is about subagents, such as one that waits for them. */
    linksHtml:call => known(call).slice(0,MOST_LINKS).map(child =>
      `<button type="button" class="subagent-link" data-subagent="${esc(child.id)}" title="${esc(titleOf(child))}">${esc(nameOf(child))}</button>`).join(''),
    /** The same as rows in the opened step. */
    referencesHtml:call => known(call).length ? rowsHtml(known(call)) : ''
  };
};
Object.assign(module.exports,{summaryOf,stateText});
