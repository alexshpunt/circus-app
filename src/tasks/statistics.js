// The view Statistics: what the tasks of the project took, all together and by group, and each task with its value.
// The tasks here have `spent`, see spent.js. An epic is not one of them, because its tasks count already.
const {createCard} = require('cards');
const {PRIORITIES} = require('tasks/words');
const {createTaskFilter,KINDS} = require('tasks/filter');
const {MEASURES,withSums,isLate,costWords,statisticsOf,show} = require('tasks/spent');
const esc = text => String(text).replace(/[&<>"]/g,sign => `&#${sign.charCodeAt()};`);
const nodeOf = html => Object.assign(document.createElement('template'),{innerHTML:html}).content.firstElementChild;
const DAY = 86400000,PERIODS = {7:'The last 7 days',30:'The last 30 days',90:'The last 90 days'},UNKNOWN = 'Not reported';
const RANKS = Object.keys(PRIORITIES),[status,priority,,milestone,label] = KINDS;
const used = key => ({spent}) => {
  const values = [...new Set(spent.usage.map(one => one[key] ?? ''))];
  return values.length ? values : [''];
};
/** agentName(id): how the user knows the agent. */
const kindsOf = agentName => [
  {id:'period',name:'Period',all:Object.keys(PERIODS),nameOf:days => PERIODS[days],of:({spent}) => {
    const age = Date.now() - (spent.ended ? Date.parse(spent.ended) : Date.now());
    return Object.keys(PERIODS).filter(days => age <= days * DAY);
  }},
  status,priority,
  {id:'agent',name:'Agent',of:used('agent'),nameOf:id => id ? agentName(id) : UNKNOWN},
  {id:'model',name:'Model',of:used('model'),nameOf:id => id || UNKNOWN},
  milestone,label,
  {id:'late',name:'Under one minute',all:['late'],nameOf:() => 'Recorded afterwards',of:({spent}) => isLate(spent) ? ['late'] : [],isExtra:true}
];
const GROUPS = {none:'no groups',priority:'priority',agent:'agent',model:'model',milestone:'milestone',label:'label'};
/** The part of one agent or model. Nobody knows which part of the time it had. */
const partOf = (task, key, id) => ({...task,spent:withSums({...task.spent,usage:task.spent.usage.filter(one => (one[key] ?? '') === id)})});
/** The groups of the tasks as {id, name, tasks}, the largest sum first. Priorities and milestones keep their own order. */
function groupsOf(all, id, {kinds,measure,milestones}) {
  const kind = kinds.find(one => one.id === id),isPart = ['agent','model'].includes(id),order = milestones.map(({name}) => name);
  const sum = own => statisticsOf(own,measure)?.total ?? -1;
  const rank = {priority:value => RANKS.indexOf(value),milestone:value => value ? order.indexOf(value) : order.length}[id];
  return [...new Set(all.flatMap(kind.of))].map(value => ({id:value,name:kind.nameOf(value),
    tasks:all.filter(task => kind.of(task).includes(value)).map(task => isPart ? partOf(task,id,value) : task)}))
    .sort((a, b) => rank ? rank(a.id) - rank(b.id) : sum(b.tasks) - sum(a.tasks));
}
const inOrder = (all, measure) => {
  const valueOf = ({spent}) => MEASURES[measure].of(spent) ?? -1;
  return all.toSorted((a, b) => valueOf(b) - valueOf(a));
};
const countOf = count => count + (count === 1 ? ' task' : ' tasks');

module.exports = function createStatistics({page,ui,client,chat,tasks,milestones,needs,list,nameOfProject,changed}) {
  const {icon} = needs,kinds = kindsOf(needs.agentName);
  const own = () => {
    const {of} = client().statistics();
    return tasks().filter(({number,parts}) => !parts && of.has(number)).map(task => ({...task,spent:withSums(of.get(task.number))}));
  };
  const filter = createTaskFilter({tasks:own,Pop:needs.Pop,icon,canGroupByProject:() => false,place:() => 'statistics ' + nameOfProject(),changed,
    focusList:() => page.querySelector('summary,.view-row')?.focus(),
    // A task in work has only a part of its values, so the averages begin with the finished ones.
    kinds,groups:GROUPS,firstGroup:'none',first:{status:['done']},orders:Object.fromEntries(Object.entries(MEASURES).map(([id,{name}]) => [id,name]))});
  function table(all) {
    const rows = Object.entries(MEASURES).map(([id,{name}]) => {
      const found = statisticsOf(all,id),missing = all.length - (found?.count ?? 0);
      const hint = missing ? ` title="${countOf(missing)} without this value"` : '';
      return `<tr${hint}><th scope="row">${name}</th>${['average','median','total'].map(key => `<td>${show(id,found?.[key])}</td>`).join('')}</tr>`;
    });
    return nodeOf(`<table class="task-statistics"><thead><tr><td></td><th scope="col">Average</th><th scope="col">Median</th><th scope="col">Total</th></tr></thead><tbody>${rows.join('')}</tbody></table>`);
  }
  function card({key,name,look,note,isOpened,isCarrier = false,fill}) {
    const isShown = ui.folds.get(key) ?? isOpened,made = createCard({name,lead:nodeOf(look),isCarrier,open:isShown,toggled(isOpen) {
      ui.folds.set(key,isOpen);
      if (isOpen) draw();
    }});
    const draw = () => {if (!made.body.children.length) made.body.append(...fill())};
    made.element.querySelector('summary').dataset.key = key;
    made.note(note);
    if (isShown) draw();
    return made.element;
  }
  const rowsOf = (all, measure) => inOrder(all,measure).map(task => {
    const row = list.linkOf(task,show(measure,MEASURES[measure].of(task.spent)));
    row.querySelector('.task-row>small').classList.add('is-value');
    return row;
  });
  const looks = {priority:id => icon(PRIORITIES[id].icon),agent:id => id ? needs.agentIcon(id) : icon('task'),model:() => icon('reasoning'),milestone:id => icon(id ? 'flag' : 'task'),label:() => icon('task')};
  function notes(all) {
    const late = filter.apply(own(),'late').length - all.length,group = filter.group();
    const {name,note} = costWords(all.flatMap(({spent}) => spent.usage));
    return [(name === 'Cost' ? '' : 'The cost is at API prices. ') + note,
      late && `${countOf(late)} under one minute ${late === 1 ? 'does' : 'do'} not count: an agent recorded ${late === 1 ? 'it' : 'them'} after the work.`,
      ['agent','model'].includes(group) && `The tokens and the cost of a group are those of this ${group}. The time is that of the whole task.`,
      group === 'label' && 'A task with several labels is in the group of each one.'].filter(Boolean);
  }
  return {
    filter,
    draw() {
      const known = client().statistics(),all = own();
      if (known.state === 'failed') return list.drawFault('The values did not come: ' + known.error);
      if (known.state === 'waiting') return page.replaceChildren(list.empty('Reading the values…'));
      if (!all.length) return page.replaceChildren(list.empty('No task has values yet. They begin when an agent takes a task.'));
      const left = filter.apply(all),measure = filter.order(),group = filter.group();
      if (!left.length) return list.drawNoneLeft(filter);
      const sum = card({key:'statistics',name:'All together',look:icon('statistics'),note:countOf(left.length),isOpened:true,
        fill:() => [table(left),...notes(left).map(text => nodeOf(`<p class="task-facts">${esc(text)}</p>`))]});
      const groups = group === 'none' ? [card({key:'statistics-tasks',name:'Tasks',look:icon('task'),note:String(left.length),isOpened:true,isCarrier:true,fill:() => rowsOf(left,measure)})]
        : groupsOf(left,group,{kinds,measure,milestones:milestones()}).map(({id,name,tasks:some}) => card({key:`statistics-${group}-${id}`,name,look:looks[group](id),isOpened:false,isCarrier:true,
          note:`${some.length} · avg. ${show(measure,statisticsOf(some,measure)?.average)}`,fill:() => [table(some),...rowsOf(some,measure)]}));
      page.replaceChildren(sum,...groups);
    }
  };
};
Object.assign(module.exports,{kindsOf,groupsOf,inOrder});
