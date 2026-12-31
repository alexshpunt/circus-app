// One task: its facts, its steps, the texts that the agent keeps in it, and what happened to it.
const {createCard} = require('cards');
const {STATUSES,PRIORITIES,countOf,timeOf} = require('tasks/words');
const drawSteps = require('tasks/steps');
const esc = text => String(text).replace(/[&<>"]/g,sign => `&#${sign.charCodeAt()};`);
const TEXTS = {
  description:['Description','document'],state:['State','place'],findings:['Findings','lightbulb'],
  deviations:['Deviations','branch'],verification:['Verification','verified']
};
const LINKS = {blocked_by:'Waits for',blocks:'Blocks',related:'Related'};

module.exports = function createTaskPage({page,ui,client,chat,mine,holderOf,isFree,needs,openTask,back}) {
  const {icon} = needs;
  const nodeOf = html => Object.assign(document.createElement('template'),{innerHTML:html}).content.firstElementChild;
  function card(key, name, look, note = '') {
    const made = createCard({name,lead:nodeOf(icon(look)),open:ui.folds.get(key) ?? true,toggled:open => ui.folds.set(key,open)});
    made.element.querySelector('summary').dataset.key = 'card-' + key;
    made.note(note);
    return made;
  }
  // The number, and the way back if the user came from another place.
  function placeOf({number}) {
    const line = nodeOf('<div class="task-place"></div>'),from = ui.trail.at(-1);
    if (from) {
      const name = from.task ?? (from.view === 'all' ? 'All tasks' : mine()?.number ?? 'This chat');
      const button = nodeOf(`<button type="button" class="minibtn" data-key="back" title="Back to ${esc(name)} (Esc)">${require('back-icon')}<span>${esc(name)}</span></button>`);
      button.onclick = back;
      line.append(button);
    }
    line.append(nodeOf(`<span>${number}</span>`));
    return line;
  }
  function copyLine({linear}) {
    if (linear?.fault) return `<p class="task-facts errc" role="status">Linear did not take the last change: ${esc(linear.fault)}</p>`;
    return linear?.copied ? `<p class="task-facts" role="status">Copied to Linear, ${timeOf(linear.copied)}</p>` : '';
  }
  function top(task) {
    const box = nodeOf('<div class="task-top"></div>'),priority = PRIORITIES[task.priority],status = STATUSES[task.status];
    const facts = [chat().isClown && (task.project ?? 'No project'),task.milestone,...task.labels ?? []].filter(Boolean).join(' · ');
    box.innerHTML = `<div class="task-title" role="heading" aria-level="2">${esc(task.title)}</div>
      <div class="task-signs"><span>${icon(status.icon)}${status.name}</span><span>${icon(priority.icon)}${priority.name}${task.reason ? ': ' + esc(task.reason) : ''}</span></div>
      ${facts ? `<p class="task-facts">${esc(facts)}</p>` : ''}${copyLine(task)}`;
    box.prepend(placeOf(task));
    // The user looks at the chat of the task already, unless he came here from the list.
    const holder = holderOf(task);
    if (holder && ui.task) {
      const row = nodeOf(`<button type="button" class="view-row" data-key="chat" title="${esc(holder.isHere ? 'This chat works on it' : 'Go to the chat ' + holder.name)}">${holder.icon}<span>${esc(holder.name)}</span><small>${holder.isHere ? 'This chat' : 'Works on it'}</small></button>`);
      row.disabled = holder.isHere || !holder.open;
      row.onclick = holder.open;
      box.append(row);
    }
    if (isFree(task)) box.append(startLine(task));
    return box;
  }
  function startLine(task) {
    const waits = task.waits_for ?? [];
    const line = nodeOf(`<div class="task-start"><button type="button" class="minibtn task-main" data-key="start" title="${esc(`A new chat ${task.project ? 'in ' + task.project : 'without a project'} opens, and its agent gets the task`)}">${needs.agentIcon(needs.nextAgent(task))}<span>Start work</span></button>${waits.length ? `<span>Waits for ${esc(waits.join(', '))}</span>` : ''}</div>`);
    line.firstChild.onclick = () => needs.start(task);
    return line;
  }
  function textCard(full, key) {
    const text = full[key];
    if (!text.trim()) return [];
    const [name,look] = TEXTS[key],made = card(key,name,look,text.trim().split('\n')[0].replace(/[*`#]|^- /g,''));
    const box = nodeOf('<div class="task-text"></div>');
    box.append(needs.markdown(text));
    made.element.classList.add('task-words');
    made.body.append(box);
    return [made.element];
  }
  function todoCard({todo}) {
    if (!todo.length) return [];
    const made = card('todo','To-do','todo',countOf(todo));
    made.body.append(drawSteps(todo,icon,ui.folds));
    return [made.element];
  }
  function linksCard(full) {
    const links = Object.entries(LINKS).flatMap(([kind,name]) => full[kind].map(link => ({...link,...client().get(link.number),kind:name})));
    if (!links.length) return [];
    const made = card('links','Linked tasks','links',String(links.length));
    made.element.classList.add('task-links');
    made.body.append(...links.map(({number,title,status,kind}) => {
      const row = nodeOf(`<button type="button" class="view-row${client().isOpen({status}) ? '' : ' off'}" data-key="link-${number}" title="${esc(number + ' ' + title)}">${icon(STATUSES[status].icon)}<span><span class="num">${number}</span>${esc(title)}</span><small>${kind}</small></button>`);
      row.onclick = () => openTask(number);
      return row;
    }));
    return [made.element];
  }
  function logCard({log}) {
    if (!log.length) return [];
    const last = log.at(-1),made = card('log','Log','remarks',`${last.by}, ${timeOf(last.time)}`);
    const list = nodeOf('<ul class="task-log"></ul>');
    list.append(...log.map(({time,by,text}) => {
      const row = nodeOf(`<li><small>${esc(by)} · ${esc(timeOf(time))}</small></li>`);
      row.append(needs.markdown(text));
      return row;
    }));
    made.body.append(list);
    return [made.element];
  }
  return {
    /** full: the texts, when they are there. */
    draw(task, full) {
      page.replaceChildren(top(task),...!full ? [] : [...textCard(full,'description'),...textCard(full,'state'),...todoCard(full),
        ...['findings','deviations','verification'].flatMap(key => textCard(full,key)),...linksCard(full),...logCard(full)]);
    }
  };
};
