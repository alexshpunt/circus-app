// The tab Tasks of the side panel. It has the task of this chat, the milestones, all tasks of its project, a graph and the statistics. A
// press on a row opens a task or a milestone in place of the view, and the way back leads to where the user was.
// The user looks and can start an agent for a free task. The agents change the tasks. The view draws again after each change
// and keeps the focus, the place and the folds.
const atPointer = require('at-pointer');
const {isPhone} = require('phone/index');
const createRowMenu = require('row-menu');
const createList = require('tasks/list');
const createPage = require('tasks/page');
const createMilestones = require('tasks/milestones');
const createGraph = require('tasks/graph');
const createFolds = require('tasks/folds');
const createStatistics = require('tasks/statistics');
const {spentOf} = require('tasks/spent');
const {createTaskFilter} = require('tasks/filter');
const {STATUSES} = require('tasks/words');
const TEXTS = ['description','state','findings','deviations','verification'];
const VIEWS = ['mine','milestones','all','graph','statistics'],MENU_WAIT_MS = 150;

/**
 * chat(): see tasks/index.js. client(): see tasks/client.js. mine(): the task of this chat. ownSteps(): of a chat without a task.
 * subscribe(run): after each change. icon(name), textIcon(name) and agentIcon(agent) as HTML, agentName(agent), markdown(text) as an element.
 * chatOf({agent, session}): the chat in the sidebar as {name, open()}, or nothing. copy(text).
 * Pop: the menu of a button. start(task): a new chat works on it. nextAgent(task): the agent that this chat gets.
 */
module.exports = function createTasksView({panels,documents,chat:ownChat,client,mine,ownSteps,subscribe,...needs}) {
  document.head.append(Object.assign(document.createElement('style'),{textContent:require('tasks/styles')}));
  const root = document.createElement('section'),bar = document.createElement('div'),page = document.createElement('div');
  root.className = 'review-frame tasks-view';
  root.id = 'docTasks';
  root.tabIndex = -1;
  root.hidden = true;
  root.setAttribute('aria-label','Tasks');
  bar.className = 'tasks-bar';
  page.className = 'tasks-page';
  documents.append(root);
  const menu = createRowMenu({root:document.body,name:'task-menu'});
  // folds: the cards that the user opened or closed. view: one of VIEWS. milestone: the ID of the one that is open. task: the
  // number of another task that lies over the view. graph: see tasks/graph.js. trail: the places before it, {view, milestone, task, scroll}.
  const ui = {view:require('panels/alone') ? 'all' : 'mine',milestone:null,task:null,trail:[],folds:createFolds(),scroll:0};

  // The project whose tasks the view shows, when it came along from another chat, see panels/held.js.
  let scope;
  const chat = () => ({...ownChat(),...scope});

  /** The tasks of the whole project around the chat, or those without one. On another machine nothing knows the projects. */
  const tasks = () => ownOf(client().all());
  const milestones = () => ownOf(client().milestones());
  function ownOf(all) {
    const {project,isFar,isClown} = chat();
    return isFar || isClown ? all : all.filter(({shared_in:whole,project_id:own}) => (whole ?? own ?? null) === (project ?? null));
  }
  /** An older Circus Core has no milestones, and then nothing leads to them. */
  // A tab of the tree without an agent has no chat whose task it could show.
  const first = require('panels/alone') ? 'all' : 'mine';
  const views = () => VIEWS.filter(view => (view !== 'mine' || first === 'mine') && (!['milestones','graph'].includes(view) || client().hasMilestones())
    && (view !== 'statistics' || client().statistics().state !== 'old'));
  const isHere = ({chat:holder}) => !!holder?.session && holder.session === chat().session && holder.agent === chat().agent;
  /** Who works on the task: {name, icon, isHere, open()}. A chat that this window does not show has no open(). */
  function holderOf(task) {
    if (!task.chat) return;
    const found = needs.chatOf(task.chat);
    return {name:found?.name ?? task.chat.name,icon:needs.agentIcon(task.chat.agent),isHere:isHere(task),open:found && (() => panels.held.takeAlong('tasks',found.open))};
  }
  /** An agent can start on it. */
  const isFree = task => !task.chat && client().isOpen(task);
  function rowMenu(task, place, row) {
    const holder = holderOf(task);
    menu.open([{head:task.number + ' ' + task.title,icon:needs.icon('task')},
      {name:'Open',icon:needs.icon('show'),run:() => openTask(task.number)},
      ...holder?.open && !holder.isHere ? [{name:'Go to the chat ' + holder.name,icon:needs.icon('window'),run:holder.open}] : [],
      ...isFree(task) ? [{name:'Start work',icon:needs.icon('newChat'),run:() => needs.start(task)}] : [],
      {name:'Copy number and title',icon:needs.textIcon('copy'),run:() => needs.copy(task.number + ': ' + task.title)}],
    element => atPointer(element,place),row);
  }
  /** The key of the tasks that the view shows, for what it stores about them. */
  const nameOfProject = () => chat().isFar ? 'machine' : chat().isClown ? 'clown' : 'project ' + (chat().project ?? '');
  const filter = createTaskFilter({tasks,Pop:needs.Pop,icon:needs.icon,canGroupByProject:() => chat().isClown,
    place:nameOfProject,
    changed() {
      draw();
      page.scrollTop = 0;
    },
    focusList:() => page.querySelector('summary,.view-row')?.focus()});
  const shared = {page,filter,ui,client,chat,tasks,milestones,mine,ownSteps,holderOf,isFree,needs,rowMenu,openTask,openMilestone,nameOfPlace,nameOfProject,back,show};
  const list = createList(shared),one = createPage({...shared,list}),plan = createMilestones({...shared,list}),graph = createGraph(shared);
  const statistics = createStatistics({...shared,list,changed() {
    draw();
    page.scrollTop = 0;
  }});
  root.append(bar,filter.element,page);

  let isPressed = false,isLate = false,drawn;
  // A new drawing during a press would take the pressed button away.
  root.addEventListener('pointerdown',() => {isPressed = true},true);
  root.addEventListener('click',() => {isPressed = false},true);
  for (const name of ['pointerup','pointercancel']) window.addEventListener(name,() => setTimeout(() => {
    isPressed = false;
    if (isLate) draw();
  }),true);

  /** What the view shows now, so that a change of another task does not draw it again. */
  function contentOf(task) {
    const known = client(),links = task && known.full(task.number);
    const values = known.statistics(),spent = ui.view === 'statistics' ? [values.state,values.error,[...values.of]] : [values.state === 'old',task && spentOf(task.number,tasks(),values.of)];
    return JSON.stringify([filter.key(),statistics.filter.key(),spent,ui.view,ui.milestone,ui.task,ui.trail,milestones(),known.state(),known.error(),chat(),ownSteps(),new Date().toDateString(),task ? [task,links,holderOf(task),isFree(task) && needs.nextAgent(task),
      links && ['blocked_by','blocks','related'].flatMap(kind => links[kind].map(({number}) => known.get(number)?.status))] : tasks().map(task => [task,holderOf(task)]),known.hasMilestones(),task?.parts && tasks().map(task => [task,holderOf(task)])]);
  }
  function draw() {
    if (root.hidden) return;
    if (isPressed) return void (isLate = true);
    // The menu belongs to a button of the old drawing.
    if (menu.isOpen()) return void (isLate ||= !!setTimeout(() => {
      isLate = false;
      draw();
    },MENU_WAIT_MS));
    isLate = false;
    const known = client();
    if (known.state() === 'here') {
      if (ui.task && !known.get(ui.task)) go(ui.trail.at(-1) ?? {view:'all'},ui.trail.slice(0,-1));
      if (!views().includes(ui.view)) go({view:'all',task:ui.task});
      if (ui.milestone && !milestones().some(({id}) => id === ui.milestone)) go({view:'milestones',task:ui.task});
    }
    const task = known.get(ui.task) ?? (ui.view === 'mine' ? mine() : undefined);
    if (task && !known.isFresh(task.number)) known.load(task.number).then(draw,() => {});
    known.readStatistics();
    const content = contentOf(task);
    if (content === drawn) return;
    drawn = content;
    const key = root.contains(document.activeElement) ? document.activeElement.dataset.key : undefined;
    const top = page.scrollTop,shown = root.dataset.shown;
    const milestone = milestones().find(({id}) => id === ui.milestone);
    root.dataset.shown = known.state() + ' ' + ui.view + ' ' + (milestone?.id ?? '') + ' ' + (task?.number ?? '');
    drawBar();
    // Only the filter of the view is in the page.
    const field = ui.view === 'statistics' ? statistics.filter : filter;
    if (!field.element.isConnected) root.querySelector('.tasks-filter').replaceWith(field.element);
    field.draw(known.state() === 'here' && !task && ['all','statistics'].includes(ui.view));
    if (known.state() !== 'here') drawState(known);
    else if (task) one.draw(task,known.full(task.number),spentOf(task.number,tasks(),known.statistics().of));
    else if (ui.view === 'mine') list.drawOwn();
    else if (ui.view === 'milestones') milestone ? plan.draw(milestone) : plan.drawAll();
    else if (ui.view === 'graph') graph.draw();
    else if (ui.view === 'statistics') statistics.draw();
    else list.draw();
    page.scrollTop = shown === root.dataset.shown ? top : ui.scroll;
    if (known.state() === 'here') ui.scroll = 0;
    if (!key) return;
    // The focus stays on the same thing, also when its row moved to another group.
    const next = root.querySelector(`[data-key="${CSS.escape(key)}"]`) ?? root;
    if (next !== document.activeElement) next.focus({preventScroll:true});
  }
  function drawState(known) {
    const words = {waiting:'Reading the tasks…',old:'The Circus Core of this chat has no tasks yet. They show here after its update.',
      failed:'The tasks did not come: ' + known.error()}[known.state()];
    if (known.state() === 'failed') list.drawFault(words);
    else page.replaceChildren(list.empty(words));
  }
  function reveal() {
    panels.openReview(root,'','Tasks','task',undefined,{by:'tasks',state:() => ({view:ui.view,milestone:ui.milestone,task:ui.task})});
    draw();
  }
  function go({view,milestone = null,task = null,scroll = 0}, trail = []) {
    Object.assign(ui,{view,milestone,task,trail,scroll});
  }
  function openTask(number) {
    if (ui.task !== number) go({view:ui.view,milestone:ui.milestone,task:number},[...ui.trail,placeNow()]);
    reveal();
    root.focus({preventScroll:true});
  }
  /** What the way back is called. */
  function nameOfPlace({view,milestone,task}) {
    if (task) return task;
    if (view === 'milestones') return milestones().find(({id}) => id === milestone)?.name ?? 'Milestones';
    // No state: the chat let its task go while a linked one was open.
    return {all:'All tasks',graph:'Graph',statistics:'Statistics'}[view] ?? mine()?.number ?? 'This chat';
  }
  const placeNow = () => ({view:ui.view,milestone:ui.milestone,task:ui.task,scroll:page.scrollTop});
  function openMilestone(id) {
    if (ui.milestone !== id || ui.task) go({view:'milestones',milestone:id},[...ui.trail,placeNow()]);
    reveal();
    root.focus({preventScroll:true});
  }
  function back() {
    const from = ui.task ?? ui.milestone;
    go(ui.trail.at(-1),ui.trail.slice(0,-1));
    draw();
    (page.querySelector(`:is([data-key="row-${from}"],[data-key="link-${from}"],[data-key="milestone-${from}"])`) ?? root).focus({preventScroll:true});
  }
  function drawBar() {
    const {name,projectName,isFar,isClown} = chat();
    const whole = isFar ? 'All tasks of this machine' : isClown ? 'The tasks of all projects' : projectName ? 'All tasks of ' + projectName : 'All tasks without a project';
    const VIEW_WORDS = {mine:['This chat','The task of ' + name],milestones:['Milestones','The milestones and their progress'],all:['All tasks',whole],graph:['Graph','The open tasks and what waits for what'],statistics:['Statistics','What the tasks took: time, tokens and cost']},shown = views();
    bar.innerHTML = '<div class="diff-view button-plate" role="radiogroup" aria-label="View">' + shown.map(view => `<button type="button" role="radio" data-key="view-${view}">${VIEW_WORDS[view][0]}</button>`).join('') + '</div>';
    [...bar.querySelectorAll('[role=radio]')].forEach((button, at) => {
      const view = shown[at],isOn = ui.view === view;
      button.title = VIEW_WORDS[view][1];
      button.setAttribute('aria-checked',isOn);
      button.tabIndex = isOn ? 0 : -1;
      button.onclick = () => show(view,true);
      button.onkeydown = event => {
        if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        show(shown.at((at + (event.key === 'ArrowRight' ? 1 : -1)) % shown.length),true);
        bar.querySelector('[aria-checked=true]').focus();
      };
    });
    // A phone has no room for all of them.
    if (isPhone) bar.querySelector('[aria-checked=true]')?.scrollIntoView({block:'nearest',inline:'center'});
  }
  root.addEventListener('keydown',event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    // In the chat this key stops the agent.
    event.preventDefault();
    event.stopPropagation();
    if (ui.trail.length) back();
  });
  subscribe(draw);
  // The tab comes to the front again, and it did not draw behind another one.
  new MutationObserver(draw).observe(root,{attributes:true,attributeFilter:['hidden']});
  panels.offer({name:'Tasks',icon:'task',get facts() {
    const own = client().ofChat(chat()),open = tasks().filter(client().isOpen).length;
    return own?.number ?? (open ? open + ' open' : '');
  },open:() => show(first)});
  panels.returns('tasks',({view,milestone,task}) => {
    go({view,milestone,task},task ? [{view,milestone,task:null,scroll:0}] : []);
    reveal();
  });
  // “This chat” is another one after the way to a chat, so its task goes along by its number.
  const lasting = place => place.view === 'mine' && !place.task ? {...place,task:mine()?.number ?? null} : place;
  panels.held.offer('tasks',{key:root.id,open:reveal,
    take(isLeaving) {
      const {project,projectName,isFar,isClown} = chat(),now = {...placeNow(),scroll:root.checkVisibility() ? page.scrollTop : ui.scroll};
      return {...isLeaving ? lasting(now) : now,trail:isLeaving ? ui.trail.map(lasting) : ui.trail,folds:[...ui.folds],graph:{...ui.graph},words:filter.words(),statisticsWords:statistics.filter.words(),
        scope:isLeaving ? {project,projectName,isFar,isClown} : scope};
    },
    put({trail,folds,graph:look,words,statisticsWords,scope:next,...place}, isHome) {
      go(place,trail);
      ui.folds = createFolds(folds);
      Object.assign(ui.graph,look);
      filter.setWords(words);
      statistics.filter.setWords(statisticsWords);
      scope = isHome ? undefined : next;
      drawn = undefined;
      delete root.dataset.shown;
      draw();
    }});
  // The search of the panel has all tasks of the project, also while this tab is closed.
  panels.addToSearch({name:'Tasks',owns:key => key === root.id,read:() => tasks().map(task => ({
    name:task.number + ' ' + task.title,note:STATUSES[task.status].name,icon:'task',group:{name:'Tasks',icon:'task'},isTab:true,
    async lines() {
      const {todo,log,...texts} = await client().load(task.number);
      return [task.reason,task.milestone,task.labels?.join(' '),task.chat?.name,...TEXTS.flatMap(key => texts[key].split('\n')),
        ...todo.map(({text}) => text),...log.flatMap(({text}) => text.split('\n'))].filter(Boolean).map(text => text.replace(/^- |[*`]/g,''));
    },
    open:() => task.number === mine()?.number ? show() : openTask(task.number)
  }))});
  /** isQuiet: the focus stays where it is. */
  function show(view = 'mine', isQuiet = false) {
    go({view});
    reveal();
    if (!isQuiet) root.focus({preventScroll:true});
  }
  return {show,openTask};
};
