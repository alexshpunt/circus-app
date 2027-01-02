// The field over all tasks: words, filters and what the groups are. The words last until the tab closes. The filters and the
// groups stay for each project, in all windows of this computer.
const {wordsOf,fits} = require('find-text'),{sliders} = require('find-icons'),{cross} = require('cross'),{chevron} = require('chevron');
const {STATUSES,PRIORITIES} = require('tasks/words');
const KEY = 'circus.task-filters',TYPING_MS = 80;
const AGENTS = {yes:'With an agent',no:'Without an agent'},GROUPS = {project:'project',status:'status',milestone:'milestone',priority:'priority'};
const esc = text => String(text).replace(/[&<>"]/g,sign => `&#${sign.charCodeAt()};`);
const namesOf = kinds => value => kinds[value]?.name ?? value;
const byName = (a, b) => !a - !b || a.localeCompare(b,'en',{numeric:true});
/**
 * of(task): its values. all: every value in its order, or those of the tasks. An empty value stands for a task without one.
 * isExtra: the tasks with a value show only when it is chosen.
 */
const KINDS = [
  {id:'status',name:'Status',of:({status}) => [status],all:Object.keys(STATUSES),nameOf:namesOf(STATUSES)},
  {id:'priority',name:'Priority',of:({priority}) => [priority],all:Object.keys(PRIORITIES),nameOf:namesOf(PRIORITIES),chip:value => namesOf(PRIORITIES)(value) + ' priority'},
  {id:'agent',name:'Agent',of:({chat}) => [chat ? 'yes' : 'no'],all:Object.keys(AGENTS),nameOf:value => AGENTS[value]},
  {id:'milestone',name:'Milestone',of:({milestone}) => [milestone ?? ''],nameOf:value => value || 'No milestone'},
  {id:'label',name:'Label',of:({labels}) => labels?.length ? labels : [''],nameOf:value => value || 'No label'}
];
/** One of the chosen values of each kind has to fit. but: the kind that does not count. */
const passes = (task, chosen, but, kinds = KINDS) => kinds.every(kind => {
  if (kind === but) return true;
  const own = chosen[kind.id] ?? [],values = own.length || kind.isExtra ? kind.of(task) : [];
  return kind.isExtra ? !values.length || values.some(value => own.includes(value)) : !own.length || values.some(value => own.includes(value));
});
const hasWords = ({number,title,milestone,parent,labels,chat}, words) => fits([number,title,milestone,parent?.title,...labels ?? [],chat?.name].filter(Boolean).join(' '),words);
/** The values of a kind with the number of tasks that each one leaves next to the other filters. */
function valuesOf(kind, tasks, chosen, kinds = KINDS) {
  const known = kind.all ?? [...new Set([...tasks.flatMap(kind.of),...chosen[kind.id] ?? []])].sort(byName);
  const left = tasks.filter(task => passes(task,chosen,kind,kinds));
  return known.map(value => ({value,name:kind.nameOf(value),count:left.filter(task => kind.of(task).includes(value)).length}));
}

function stored() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}
/**
 * tasks(): all of the view. place(): the key of the project. canGroupByProject(): the view has several projects. changed(): draws the list.
 * kinds and groups: as KINDS and GROUPS. firstGroup: before the user chose one. first: the filters until the user changes them.
 * orders: what the tasks can be sorted by, {id: name}, the first one until the user chooses. Without them there is no such button.
 */
function createTaskFilter({tasks,place,canGroupByProject,changed,Pop,icon,focusList,kinds = KINDS,groups = GROUPS,firstGroup = 'status',first = {},orders}) {
  const element = document.createElement('div');
  element.className = 'tasks-filter';
  element.innerHTML = `<div class="find-field">${icon('find')}<input type="text" placeholder="Filter tasks…" aria-label="Filter tasks" title="Number, title, epic, milestone, label or chat" spellcheck="false">
    <button type="button" class="icon-button clear" title="Clear" aria-label="Clear" hidden>${cross}</button>
    <button type="button" class="icon-button find-options" title="Choose filters" aria-label="Choose filters" aria-expanded="false">${sliders}</button></div>
    <div class="find-settings" role="group" aria-label="Filters" hidden></div>
    <div class="tasks-filter-line"><span role="status"></span>${orders ? '<button type="button" class="minibtn" data-order aria-haspopup="menu" title="What the tasks are sorted by"></button>' : ''}<button type="button" class="minibtn" data-group aria-haspopup="menu" title="What the groups are"></button></div>
    <div class="tasks-chips"></div>`;
  const $ = selector => element.querySelector(selector),query = $('input'),clear = $('.clear'),options = $('.find-options'),settings = $('.find-settings');
  const chips = $('.tasks-chips'),count = $('[role=status]'),groupButton = $('[data-group]'),orderButton = $('[data-order]');
  const chosen = () => stored()[place()] ?? first;
  const groupOf = () => {
    const {group} = chosen();
    return group && (group !== 'project' || canGroupByProject()) ? group : canGroupByProject() && groups.project ? 'project' : firstGroup;
  };
  const orderOf = () => orders && (orders[chosen().order] ? chosen().order : Object.keys(orders)[0]);
  /** What stays when the filters go. */
  const look = () => {
    const {group,order} = chosen();
    return {group,order};
  };
  const active = () => kinds.flatMap(kind => (chosen()[kind.id] ?? []).map(value => ({kind,value})));
  const isActive = () => !!query.value.trim() || active().length > 0;

  function keep(next) {
    const all = stored(),facts = Object.entries(next).filter(([,value]) => value?.length);
    // No filter is a choice too, where some are there at first.
    if (facts.length || Object.keys(first).length) all[place()] = Object.fromEntries(facts);
    else delete all[place()];
    // A full storage must not stop the choice for long: the page says nothing, and the next one tries again.
    try { localStorage.setItem(KEY,JSON.stringify(all)); }
    catch (error) { console.error('The filters of the tasks were not stored:',error); }
    changed();
  }
  function turn(id, value) {
    const now = chosen(),own = now[id] ?? [];
    keep({...now,[id]:own.includes(value) ? own.filter(other => other !== value) : [...own,value]});
  }
  const reset = () => {
    query.value = '';
    keep(look());
  };
  /** but: the ID of a kind that does not count. */
  const apply = (all, but) => {
    const words = wordsOf(query.value),now = chosen();
    return all.filter(task => passes(task,now,but && kinds.find(({id}) => id === but),kinds) && hasWords(task,words));
  };
  function drawChips() {
    const at = [...chips.children].indexOf(document.activeElement),all = active();
    chips.hidden = !all.length;
    chips.replaceChildren(...all.map(({kind,value}) => {
      const name = (kind.chip ?? kind.nameOf)(value);
      const chip = Object.assign(document.createElement('button'),{type:'button',className:'minibtn',title:'Remove the filter ' + name,onclick:() => turn(kind.id,value)});
      chip.innerHTML = `<span>${esc(name)}</span>${cross}`;
      return chip;
    }),...all.length > 1 ? [Object.assign(document.createElement('button'),{type:'button',className:'again',textContent:'Clear all',title:'Remove all filters',onclick:reset})] : []);
    if (at >= 0) (chips.children[Math.min(at,chips.children.length - 1)] ?? query).focus();
  }
  function drawSettings() {
    if (settings.hidden) return;
    const {kind:heldKind,value:heldValue} = document.activeElement?.closest?.('.find-settings') ? document.activeElement.dataset : {},top = settings.scrollTop;
    const words = wordsOf(query.value),now = chosen(),own = tasks().filter(task => hasWords(task,words));
    settings.innerHTML = kinds.map(kind => {
      const values = valuesOf(kind,own,now,kinds);
      if (!kind.all && values.every(({value}) => !value)) return '';
      return `<h2>${kind.name}</h2>` + values.map(({value,name,count}) => `<label><input type="checkbox" data-kind="${kind.id}" data-value="${esc(value)}"${now[kind.id]?.includes(value) ? ' checked' : ''}><span>${esc(name)}</span><span class="count">${count}</span></label>`).join('');
    }).join('');
    settings.scrollTop = top;
    if (heldKind) [...settings.querySelectorAll('input')].find(({dataset}) => dataset.kind === heldKind && dataset.value === heldValue)?.focus({preventScroll:true});
  }
  function showSettings(isOpen) {
    settings.hidden = !isOpen;
    options.setAttribute('aria-expanded',isOpen);
    drawSettings();
    if (isOpen) settings.querySelector('input').focus();
  }
  let typing;
  query.oninput = () => {
    clearTimeout(typing);
    typing = setTimeout(changed,TYPING_MS);
  };
  clear.onclick = () => {
    query.value = '';
    changed();
    query.focus();
  };
  options.onclick = () => showSettings(settings.hidden);
  settings.onchange = ({target}) => turn(target.dataset.kind,target.dataset.value);
  const choose = (button, key, names, current) => Pop.open({anchor:button,width:180,align:'right',onPick:({id}) => {
    keep({...chosen(),[key]:id});
    button.focus();
  },items:Object.entries(names).map(([id,name]) => ({id,name:name[0].toUpperCase() + name.slice(1),current:id === current}))});
  groupButton.onclick = () => choose(groupButton,'group',Object.fromEntries(Object.entries(groups).filter(([id]) => id !== 'project' || canGroupByProject())),groupOf());
  if (orders) orderButton.onclick = () => choose(orderButton,'order',orders,orderOf());
  document.addEventListener('pointerdown',({target}) => {
    if (!settings.hidden && !settings.contains(target) && !options.contains(target)) showSettings(false);
  });
  element.addEventListener('keydown',event => {
    if (event.key === 'Escape' && !settings.hidden) {
      showSettings(false);
      options.focus();
    } else if (event.key === 'Escape' && query.value) clear.click();
    else if (event.key === 'ArrowDown' && event.target === query) focusList();
    else return;
    event.preventDefault();
    event.stopPropagation();
  });
  return {
    element,apply,isActive,reset,
    words:() => query.value,
    setWords(words) {
      query.value = words;
    },
    /** The list shows only these. facts: the chosen values of each kind. */
    only(facts) {
      query.value = '';
      keep({...look(),...facts});
    },
    group:groupOf,order:orderOf,
    /** What the list depends on. */
    key:() => JSON.stringify([query.value,chosen(),groupOf(),orderOf()]),
    /** isShown: the view is the list. */
    draw(isShown) {
      const all = isShown ? tasks() : [];
      element.hidden = !all.length;
      if (!all.length) return showSettings(false);
      clear.hidden = !query.value;
      const left = apply(all).length,word = all.length === 1 ? ' task' : ' tasks';
      count.textContent = isActive() || left < all.length ? left + ' of ' + all.length + word : all.length + word;
      groupButton.innerHTML = `<span>${groupOf() === 'none' ? 'No groups' : 'By ' + groups[groupOf()]}</span>${chevron('down')}`;
      if (orders) orderButton.innerHTML = `<span>Sorted by ${orders[orderOf()].toLowerCase()}</span>${chevron('down')}`;
      drawChips();
      drawSettings();
    }
  };
}
module.exports = {createTaskFilter,KINDS,passes,hasWords,valuesOf};
