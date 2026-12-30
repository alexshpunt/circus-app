// The work of a subagent in the side panel: its task, its steps and its result. The user can only read it.
const createList = require('subagents/list');
const {isRunning,nameOf,lastAnswer} = require('real/subagents');

const esc = text => String(text).replace(/[&<>"]/g,sign => `&#${sign.charCodeAt()};`);
const NOTE = 'Belongs to the agent of this chat. You can read it, but only the agent writes to it.';
// The reader is at the end within this distance, in pixels.
const NEAR_END = 40;
const partHtml = (title, html) => `<section class="subagent-part"><h3>${title}</h3><div class="md">${html}</div></section>`;
const stateHtml = (html, look = '') => `<p class="subagent-state ${look}">${html}</p>`;

/**
 * store(): what is known of the subagents, see real/subagents. documents(): the element that holds the views. panels(): the side panel. stepsOf(turn): the IDs of its steps
 * with their times. stepHtml(turn, key, id): one of them. key: stands for the turn, see turnOf(). markdown(text): HTML.
 * list: what the list needs. patch: see patchContent().
 */
module.exports = function createSubagentView({main,documents,store,panels,stepsOf,stepHtml,markdown,patch,list:needs}) {
  const list = createList({...needs,store}),views = new Map();
  let timer;

  function createView(child) {
    const key = 's' + (views.size + 1),root = document.createElement('section'),content = document.createElement('div');
    root.className = 'review-frame subagent-view';
    root.id = 'docSubagent' + key;
    root.tabIndex = -1;
    root.setAttribute('aria-label','Work of ' + nameOf(child));
    content.className = 'subagent-work';
    root.append(content);
    root.addEventListener('keydown',event => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      // In the chat this key stops the agent.
      event.preventDefault();
      event.stopPropagation();
      panels().closeTab(root.id);
      mark();
      main.querySelector(`#chat [data-subagent="${CSS.escape(child.id)}"]`)?.focus();
    });
    const view = {id:child.id,key,root,content};
    root.addEventListener('click',event => {
      if (!event.target.closest('[data-subagent-again]')) return;
      store().load(store().get(child.id));
      draw(view);
    });
    views.set(child.id,view);
    return view;
  }
  function open(id) {
    const child = store()?.get(id);
    if (!child || !panels()) return;
    const view = views.get(id) ?? createView(child);
    if (!view.root.isConnected) documents().append(view.root);
    store().load(child);
    draw(view);
    panels().openReview(view.root,'',nameOf(child),'people');
    view.root.focus({preventScroll:true});
    mark();
  }

  function turnHtml(turn, key, isFirst) {
    const rows = stepsOf(turn).map(({id,at}) => ({at,html:() => stepHtml(turn,key,id)}));
    for (const {at,text} of turn.responses) rows.push({at,isText:true,html:() => `<div class="response md">${markdown(text)}</div>`});
    rows.sort((a, b) => a.at - b.at);
    // The last text is the result, unless the work goes on after it.
    const result = !turn.working && rows.at(-1)?.isText ? rows.pop() : undefined;
    return (turn.user ? partHtml(isFirst ? 'Task from the agent' : 'Message from the agent',markdown(turn.user)) : '')
      + (rows.length ? `<div class="work-list" role="group" aria-label="Steps">${rows.map(({html}) => html()).join('')}</div>` : '')
      + (result ? partHtml('Result',result.html()) : '');
  }
  function endHtml(child) {
    const spent = store().spent(child),time = spent === undefined ? '' : needs.duration(spent);
    if (child.problem) return stateHtml(esc(`Its work did not load: ${child.problem}`),'errc')
      + '<button type="button" class="minibtn" data-subagent-again title="Load the work again">Try again</button>';
    if (!child.isWhole) return stateHtml('Loading its work…');
    if (child.state === 'works') return stateHtml(time ? `Works for <time>${time}</time>…` : 'Works…');
    if (child.state === 'asks') return stateHtml('Waits for your answer in the chat');
    if (child.state === 'failed') return stateHtml(esc(child.reason ?? 'The subagent failed'),'errc');
    if (child.state === 'stopped') return stateHtml(time ? 'Stopped after ' + time : 'Stopped');
    if (child.state === 'unknown') return stateHtml('The agent did not tell how it ended');
    return time ? stateHtml('Worked for ' + time) : '';
  }
  function draw({id,key,root,content}) {
    const child = store()?.get(id);
    if (!child) return;
    const {turns} = child.reader,atEnd = root.scrollHeight - root.scrollTop - root.clientHeight < NEAR_END && root.scrollTop > 0;
    const task = child.task ?? child.description,result = isRunning(child) ? '' : child.result?.trim();
    const work = child.isWhole ? turns.map((turn,at) => turnHtml(turn,key + '-' + at,!at)).join('') : '';
    const hasTask = child.isWhole && !!turns[0]?.user;
    patch(content,(task && !hasTask ? partHtml('Task from the agent',markdown(task)) : '') + work
      + (result && result !== lastAnswer(child.reader) ? partHtml('Result',markdown(result)) : '')
      + endHtml(child) + `<p class="subagent-note">${NOTE}</p>`);
    if (atEnd) root.scrollTop = root.scrollHeight;
    panels()?.nameTab(root.id,nameOf(child));
  }
  // The row of the subagent whose work is on the screen.
  function mark() {
    const shown = new Set([...views.values()].filter(({root}) => panels()?.shows(root.id)).map(({id}) => id));
    for (const row of main.querySelectorAll('.subagent')) {
      const isShown = shown.has(row.dataset.subagent);
      row.classList.toggle('on',isShown);
      if (isShown) row.setAttribute('aria-current','true');
      else row.removeAttribute('aria-current');
    }
  }
  function say(element, text) { if (element.textContent !== text) element.textContent = text; }
  function tick() {
    for (const time of main.querySelectorAll('[data-subagent-state]')) {
      const child = store()?.get(time.dataset.subagentState);
      if (child && isRunning(child)) say(time,list.stateOf(child));
    }
    // Its time goes on, and also the pause before a next try.
    for (const view of views.values()) if (isRunning(store()?.get(view.id) ?? {}) && panels()?.shows(view.root.id)) draw(view);
    mark();
  }

  return {
    list,open,
    /** Draws what is open, after a change. */
    draw() {
      // The UI kit loads this module for the look of a step and has no chat.
      timer ??= setInterval(tick,1000);
      for (const view of views.values()) if (panels()?.shows(view.root.id)) draw(view);
      mark();
    },
    /** The turn of a step in such a view, by the key that its element has. */
    turnOf(key) {
      const [own,at] = String(key).split('-'),view = [...views.values()].find(({key}) => key === own);
      return view && store()?.get(view.id)?.reader.turns[at];
    },
    /** What the agent of the chat does while it only waits. */
    waiting() {
      const count = store()?.working() ?? 0;
      return count ? 'Waits for ' + (count > 1 ? count + ' subagents' : 'a subagent') : '';
    }
  };
};
