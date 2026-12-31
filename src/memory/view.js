// The tab Memory of the side panel: a tree of all records that belong to this chat, as the tree of Files, and the page of the
// chosen place next to it. In a narrow panel the page takes the place of the tree.
const {create,button} = require('memory/dom');
const createPages = require('memory/page');
const {createTree} = require('files/tree');
const createTreePlace = require('files/tree-place');
const {chevron} = require('chevron');

// The least width of the panel that has room for the tree next to the page, as in Files.
const TREE_ROOM = 660;

/** places: see memory/places.js. access: see memory/index.js. subscribe(run): after each change. showHere(number): the row in this chat. */
module.exports = function createMemoryView({panels,documents,chat,client,places,access,subscribe,showHere,...needs}) {
  const {icon} = needs,root = document.createElement('section');
  root.className = 'review-frame memory-tab tree-view no-file';
  root.id = 'docMemory';
  root.tabIndex = -1;
  root.hidden = true;
  root.setAttribute('aria-label','Memory');
  root.innerHTML = `<div class="review-head"><div class="review-bar"><button type="button" class="icon-button" data-back title="Back to the place before" aria-label="Back">${require('back-icon')}</button>
    <button type="button" class="icon-button" data-home title="Go to the tree of the memory" aria-label="Home">${icon('home')}</button>
    <button type="button" class="files-toggle review-file" aria-expanded="false" title="The tree of the memory">${icon('memory')}<span></span>${chevron()}</button></div></div>
    <div class="memory-state" hidden></div>
    <div class="changes-view"><nav class="file-tree" aria-label="Memory" hidden></nav><div class="review-stage"><div class="memory-page" tabindex="0"></div></div></div>`;
  documents.append(root);
  const find = selector => root.querySelector(selector);
  const head = find('.review-head'),toggle = find('.files-toggle'),nav = find('.file-tree'),page = find('.memory-page'),state = find('.memory-state'),body = find('.changes-view');
  // The places from before, for the button that leads back.
  const past = [];
  let current,isPressed = false,isLate = false,drawn;

  function permission() {
    const {by,isOwn,name,canChange} = access.here();
    if (!canChange) return [];
    const input = create('input',{type:'checkbox',checked:!!by,disabled:!!by && !isOwn});
    input.onchange = () => access.allowHere(input.checked);
    const line = create('label',{className:'settings-switch memory-permission',title:by && !isOwn ? by + ' gives it to this project. Change it in Settings' : 'This changes nothing for agents of other projects'},
      input,create('span',{textContent:`Agents in ${name} can read these`}));
    return [create('div',{className:'memory-permissions'},line,button('minibtn','All projects','See in Settings who reads your personal records',access.openSettings))];
  }
  function source(by, number) {
    if (by.session === chat().session && by.agent === chat().agent) return showHere(number);
    const found = needs.chatOf(by);
    if (found) found.open();
    else needs.toast('This chat is closed. Settings → History has the deleted chats');
  }
  const pages = createPages({chat,client,places,go,source,permission,needs});
  const tree = createTree({element:nav,rows:[],show:go,leave:() => treePlace.leave(),composerIcon:icon,esc:needs.esc,label:'Memory',folded:true,
    // Without room for a page next to the tree, a press only folds a catalog, so the user stays in the tree.
    opensFolders:() => treePlace.beside()});
  // The search of the panel finds the records, so the tree needs no field of its own.
  nav.querySelector('.pop-filter').hidden = true;
  const treePlace = createTreePlace({root,toggle,box:nav,tree:() => tree,options:{},name:'tree',save() {},room:() => TREE_ROOM,full:() => !current});

  function go(place) {
    if (place !== current) {
      past.push(current);
      current = place;
    }
    draw(true);
    treePlace.chosen(page);
    page.focus({preventScroll:true});
  }
  /** left: the place that the user comes from. */
  function toTree(left = current) {
    // The way starts again at the tree, so Back leads no further than to it.
    past.length = 0;
    current = undefined;
    draw(true);
    tree.focus(left);
  }
  function back() {
    const left = current;
    current = past.pop();
    if (!current) return toTree(left);
    draw(true);
    page.focus({preventScroll:true});
  }
  find('[data-back]').onclick = back;
  find('[data-home]').onclick = () => toTree();

  // A new drawing during a press would take the pressed button away.
  root.addEventListener('pointerdown',() => {isPressed = true},true);
  root.addEventListener('click',() => {isPressed = false},true);
  for (const name of ['pointerup','pointercancel']) window.addEventListener(name,() => setTimeout(() => {
    isPressed = false;
    if (isLate) draw();
  }),true);

  function drawState(known) {
    const phase = known.state(),words = {waiting:'Reading the memory…',old:'The Circus Core of this chat has no memory yet. It shows here after its update.',
      failed:'The memory did not come: ' + known.error()}[phase];
    state.replaceChildren(create('p',{textContent:words,...phase === 'failed' && {role:'alert'}}),...phase === 'failed' ? [button('minibtn','Try again','Read the memory again',known.read)] : []);
  }
  /** isMoved: another place, so it starts at its top. */
  function draw(isMoved = false) {
    if (root.hidden) return;
    if (isPressed && !isMoved) return void (isLate = true);
    isLate = false;
    const known = client(),isReady = known.state() === 'here';
    const rows = isReady ? places.rows() : [];
    // Each chat once, because the search for a chat goes through the whole sidebar.
    const authors = current && isReady ? [...new Map(known.steps().filter(({by}) => by).map(({by}) => [by.agent + ' ' + by.session,by])).values()] : [];
    const content = JSON.stringify([known.state(),known.error(),current?.key,rows.map(({print}) => print),new Date().toDateString(),access.here(),
      current && isReady && [known.records(),known.steps(),current.number && known.stepsOf(current.number),authors.map(by => needs.chatOf(by)?.name)]]);
    if (content === drawn) return;
    drawn = content;
    state.hidden = isReady;
    head.hidden = !isReady || !current;
    body.hidden = !isReady;
    root.classList.toggle('no-file',!current);
    if (!isReady) return drawState(known);
    tree.setRows(rows);
    if (current) {
      toggle.children[1].textContent = pages.nameOf(current);
      const hadFocus = pages.isActing() || page.contains(document.activeElement) && document.activeElement !== page,isSwitch = !!document.activeElement.closest('.memory-permission'),top = page.scrollTop;
      page.replaceChildren(...pages.draw(current));
      page.scrollTop = isMoved ? 0 : top;
      if (hadFocus && !isMoved) (page.querySelector(isSwitch ? '.memory-permission input' : '.memory-actions button') ?? page).focus({preventScroll:true});
    }
    tree.choose(current);
    treePlace.place();
  }
  function reveal() {
    panels.openReview(root,'','Memory','memory',undefined,{by:'memory',state:() => ({number:current?.number})});
    draw();
  }
  function show(number) {
    reveal();
    if (number) go(places.to.record(number));
    else root.focus({preventScroll:true});
  }
  root.addEventListener('keydown',event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    // In the chat this key stops the agent.
    event.preventDefault();
    event.stopPropagation();
    if (current) back();
  });
  subscribe(() => draw());
  // The tab comes to the front again, and it did not draw behind another one.
  new MutationObserver(() => draw()).observe(root,{attributes:true,attributeFilter:['hidden']});
  const shown = () => places.scopes().flatMap(scope => places.catalogsOf(scope.id).flatMap(catalog => places.recordsOf(catalog.id).map(record => ({scope,catalog,record}))));
  panels.offer({name:'Memory',icon:'memory',get facts() {
    const count = shown().length;
    return count ? count + (count === 1 ? ' record' : ' records') : '';
  },open:() => show()});
  panels.returns('memory',({number}) => {
    if (number) {
      past.length = 0;
      past.push(undefined);
      current = places.to.record(number);
    }
    reveal();
  });
  // The search of the panel has all records of this chat, also while this tab is closed.
  panels.addToSearch({name:'Memory',owns:key => key === root.id,read:() => shown().map(({scope,catalog,record}) => ({
    name:record.name,note:catalog.name,icon:'memory',group:{name:'Memory of ' + scope.name,icon:'memory'},isTab:true,
    lines:() => [record.summary,...record.text.split('\n').filter(Boolean).map(text => text.replace(/\*\*/g,''))],open:() => show(record.number)}))});
  return {show};
};
