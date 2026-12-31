// The tab Tasks of the side panel. It has two views: the task of this chat, and all tasks of its project. A press on a row
// opens another task in place of the view, and the way back leads to where the user was.
// The user looks and can start an agent for a free task. The agents change the tasks. The view draws again after each change and keeps the focus, the place and
// the folds.
const atPointer = require('at-pointer');
const createRowMenu = require('row-menu');
const createList = require('tasks/list');
const createPage = require('tasks/page');
const {createTaskFilter} = require('tasks/filter');
const {STATUSES} = require('tasks/words');
const TEXTS = ['description','state','findings','deviations','verification'];
const MENU_WAIT_MS = 150;

/**
 * chat(): see tasks/index.js. client(): see tasks/client.js. mine(): the task of this chat. ownSteps(): of a chat without a task.
 * subscribe(run): after each change. icon(name), textIcon(name) and agentIcon(agent) as HTML, markdown(text) as an element.
 * chatOf({agent, session}): the chat in the sidebar as {name, open()}, or nothing. copy(text).
 * Pop: the menu of a button. start(task): a new chat works on it. nextAgent(task): the agent that this chat gets.
 */
module.exports = function createTasksView({panels,documents,chat,client,mine,ownSteps,subscribe,...needs}) {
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
  // folds: the cards that the user opened or closed. view: 'mine' or 'all'. task: the number of another task that lies over the
  // view. trail: the places before it, {view, task, scroll}.
  const ui = {view:'mine',task:null,trail:[],folds:new Map(),scroll:0};

  /** The tasks of the whole project around the chat, or those without one. On another machine nothing knows the projects. */
  function tasks() {
    const {project,isFar,isClown} = chat(),all = client().all();
    return isFar || isClown ? all : all.filter(({shared_in:whole,project_id:own}) => (whole ?? own ?? null) === (project ?? null));
  }
  const isHere = ({chat:holder}) => !!holder?.session && holder.session === chat().session && holder.agent === chat().agent;
  /** Who works on the task: {name, icon, isHere, open()}. A chat that this window does not show has no open(). */
  function holderOf(task) {
    if (!task.chat) return;
    const found = needs.chatOf(task.chat);
    return {name:found?.name ?? task.chat.name,icon:needs.agentIcon(task.chat.agent),isHere:isHere(task),open:found?.open};
  }
  /** An agent can start on it. */
  const isFree = task => !task.chat && client().isOpen(task);
  function rowMenu(task, place, row) {
    const holder = holderOf(task);
    menu.open([{head:task.number + ' ' + task.title,icon:needs.icon('task')},
      {name:'Open',icon:needs.icon('show'),key:'Enter',run:() => openTask(task.number)},
      ...holder?.open && !holder.isHere ? [{name:'Go to the chat ' + holder.name,icon:needs.icon('window'),run:holder.open}] : [],
      ...isFree(task) ? [{name:'Start work',icon:needs.icon('newChat'),run:() => needs.start(task)}] : [],
      {name:'Copy number and title',icon:needs.textIcon('copy'),run:() => needs.copy(task.number + ': ' + task.title)}],
    element => atPointer(element,place),row);
  }
  const filter = createTaskFilter({tasks,Pop:needs.Pop,icon:needs.icon,canGroupByProject:() => chat().isClown,
    place:() => chat().isFar ? 'machine' : chat().isClown ? 'clown' : 'project ' + (chat().project ?? ''),
    changed() {
      draw();
      page.scrollTop = 0;
    },
    focusList:() => page.querySelector('summary,.view-row')?.focus()});
  root.append(bar,filter.element,page);
  const shared = {page,filter,ui,client,chat,tasks,mine,ownSteps,holderOf,isFree,needs,rowMenu,openTask,back,show};
  const list = createList(shared),one = createPage(shared);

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
    return JSON.stringify([filter.key(),ui.view,ui.task,ui.trail,known.state(),known.error(),chat(),ownSteps(),new Date().toDateString(),task ? [task,links,holderOf(task),isFree(task) && needs.nextAgent(task),
      links && ['blocked_by','blocks','related'].flatMap(kind => links[kind].map(({number}) => known.get(number)?.status))] : tasks().map(task => [task,holderOf(task)])]);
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
    if (ui.task && known.state() === 'here' && !known.get(ui.task)) go(ui.trail.at(-1) ?? {view:'all'},ui.trail.slice(0,-1));
    const task = known.get(ui.task) ?? (ui.view === 'mine' ? mine() : undefined);
    if (task && !known.isFresh(task.number)) known.load(task.number).then(draw,() => {});
    const content = contentOf(task);
    if (content === drawn) return;
    drawn = content;
    const key = root.contains(document.activeElement) ? document.activeElement.dataset.key : undefined;
    const top = page.scrollTop,shown = root.dataset.shown;
    root.dataset.shown = ui.view + ' ' + (task?.number ?? '');
    drawBar();
    filter.draw(known.state() === 'here' && !task && ui.view === 'all');
    if (known.state() !== 'here') drawState(known);
    else if (task) one.draw(task,known.full(task.number));
    else if (ui.view === 'mine') list.drawOwn();
    else list.draw();
    page.scrollTop = shown === root.dataset.shown ? top : ui.scroll;
    ui.scroll = 0;
    if (!key) return;
    // The focus stays on the same thing, also when its row moved to another group.
    const next = root.querySelector(`[data-key="${CSS.escape(key)}"]`) ?? root;
    if (next !== document.activeElement) next.focus({preventScroll:true});
  }
  function drawState(known) {
    const words = {waiting:'Reading the tasks…',old:'The Circus Core of this chat has no tasks yet. They show here after its update.',
      failed:'The tasks did not come: ' + known.error()}[known.state()];
    const box = Object.assign(document.createElement('div'),{className:'tasks-empty'});
    box.append(Object.assign(document.createElement('p'),{textContent:words}));
    if (known.state() === 'failed') {
      const again = Object.assign(document.createElement('button'),{type:'button',className:'minibtn',textContent:'Try again',title:'Read the tasks again',onclick:known.read});
      again.dataset.key = 'again';
      box.append(again);
    }
    page.replaceChildren(box);
  }
  function reveal() {
    panels.openReview(root,'','Tasks','task',undefined,{by:'tasks',state:() => ({view:ui.view,task:ui.task})});
    draw();
  }
  function go({view,task = null,scroll = 0}, trail = []) {
    Object.assign(ui,{view,task,trail,scroll});
  }
  function openTask(number) {
    if (ui.task !== number) go({view:ui.view,task:number},[...ui.trail,{view:ui.view,task:ui.task,scroll:page.scrollTop}]);
    reveal();
    root.focus({preventScroll:true});
  }
  function back() {
    const from = ui.task;
    go(ui.trail.at(-1),ui.trail.slice(0,-1));
    draw();
    (page.querySelector(`:is([data-key="row-${from}"],[data-key="link-${from}"])`) ?? root).focus({preventScroll:true});
  }
  function drawBar() {
    const {name,projectName,isFar,isClown} = chat();
    bar.innerHTML = `<div class="diff-view button-plate" role="radiogroup" aria-label="View">
      <button type="button" role="radio" data-key="view-mine">This chat</button><button type="button" role="radio" data-key="view-all">All tasks</button></div>`;
    [...bar.querySelectorAll('[role=radio]')].forEach((button, at) => {
      const view = ['mine','all'][at],isOn = ui.view === view;
      button.title = !at ? 'The task of ' + name : isFar ? 'All tasks of this machine' : isClown ? 'The tasks of all projects' : projectName ? 'All tasks of ' + projectName : 'All tasks without a project';
      button.setAttribute('aria-checked',isOn);
      button.tabIndex = isOn ? 0 : -1;
      button.onclick = () => show(view,true);
      button.onkeydown = event => {
        if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        show(['all','mine'][at],true);
        bar.querySelector('[aria-checked=true]').focus();
      };
    });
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
  },open:() => show()});
  panels.returns('tasks',({view,task}) => {
    go({view,task},task ? [{view,task:null,scroll:0}] : []);
    reveal();
  });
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
