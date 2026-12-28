// Changes: the diff of all files in the side panel. A comment belongs to a block of changes, to lines or to words.
// The popup, the list and the way into the draft are those of Files (document-review/notes.js).
const {scopeOf} = require('changes/lines');
const {rowsOf,createTree} = require('files/tree');
const {findPlace} = require('annotations/places');
const SPLIT_WIDTH = 760;
// The least width of the panel that has room for the tree next to the diff.
const treeRoom = split => split ? 980 : 660;

module.exports = function startChanges({files,options,save,panels,feedback,reviewThread,Pop,composerIcon,textIcon,snapshots,steps,openWith}) {
  const {editDiff,diffText,changeCount,fileName,counted,fileFate,chevron,esc} = steps;
  const layout = require('changes/layout')(steps);

  const root = document.createElement('section');
  root.id = 'docChanges';
  root.hidden = true;
  root.setAttribute('aria-label','Changes');
  root.innerHTML = `<div class="review-head"><div class="review-bar">
    <button class="files-toggle" aria-expanded="false" title="File tree">${composerIcon('folder')}<span></span>${chevron()}</button>
    <div class="file-steps button-plate" role="group" aria-label="Files">
      <button data-step="-1" title="Previous file" aria-label="Previous file">${textIcon('send')}</button>
      <button data-step="1" title="Next file" aria-label="Next file">${textIcon('send')}</button>
    </div>
    <span class="files-total"></span>
    <div class="diff-view button-plate" role="radiogroup" aria-label="View">
      <button role="radio" data-view="unified" title="One column">Unified</button>
      <button role="radio" data-view="split" title="Old and new side by side">Split</button>
    </div>
    <button class="review-count" aria-expanded="false" title="Annotations">${composerIcon('prompt')}<span></span></button>
  </div></div>
  <div class="review-list" hidden aria-label="Annotations"></div>
  <div class="changes-view"><nav class="file-tree" aria-label="File tree" hidden></nav>
    <div class="review-stage"><div class="review-page diff-page" tabindex="0" aria-label="Changed files"></div></div></div>`;
  const find = selector => root.querySelector(selector);
  const page = find('.diff-page'), toggle = find('.files-toggle'), stepper = find('.file-steps'), views = find('.diff-view');
  let split = options.splitDiff === true;

  // The diff has the order of the tree.
  const rows = rowsOf(files);
  const docs = rows.filter(row => row.file).map(({file:edit}) => {
    const diff = editDiff(edit);
    return {name:edit.path,changes:edit,page,diff,blocks:layout.blocksOf(diff.rows),answer:edit.answer};
  });
  const notes = require('document-review/notes')({root,stage:find('.review-stage'),counter:find('.review-count'),
    list:find('.review-list'),feedback,reviewThread,panels,Pop,prepare,bring,repaint() {
      drawing.refresh();
      tree.counts(edit => annotations.filter(note => note.doc.changes === edit).length);
    }});
  // A drawing belongs to the page as a whole, because the screen can show several files.
  const sheet = {name:'Changes',page}, drawing = snapshots.create({root,current:() => sheet,before:find('.review-count'),notes:() => notes});
  sheet.shots = drawing;
  const {annotations,show,close,refresh} = notes;
  const treeBox = find('.file-tree');
  const tree = createTree({element:treeBox,rows,show:choose,leave:() => treePlace.leave(),composerIcon,fileFate,esc});
  openWith.rows(treeBox,tree,file => fileFate(file) === 'deleted');
  const docOf = element => docs.find(doc => doc.element === element?.closest('.changed-file'));
  const {rowsAt,place,noteAt,create} = require('changes/line-notes')({page,docOf,fileName,notes,pressed(event) {
    const button = event.target.closest('.change-note'), doc = docOf(button);
    if (button) create(doc,{rows:doc.blocks[button.dataset.block].map(({index}) => index)});
    return !!button;
  }});

  function drawFile(doc) {
    // A new or a deleted file has only one side.
    const twoSides = split && doc.diff.added > 0 && doc.diff.removed > 0 || split && doc.diff.rows.some(row => row.kind === 'same');
    doc.element.querySelector('.changed-code').innerHTML = layout.html(doc.diff.rows,twoSides);
    doc.blocks.forEach((block,index) => {
      const first = twoSides && block.find(row => row.kind === 'added') || block[0];
      const button = document.createElement('button');
      button.className = 'change-note';
      button.dataset.block = index;
      button.title = 'Comment on this change';
      button.setAttribute('aria-label',`Comment on the change at ${scopeOf(block)}`);
      button.innerHTML = composerIcon('comment');
      rowsAt(doc,[first.index])[0].append(button);
    });
  }
  function draw() {
    for (const doc of docs) drawFile(doc);
    for (const button of views.children) button.setAttribute('aria-checked',String((button.dataset.view === 'split') === split));
    for (const button of views.children) button.tabIndex = button.getAttribute('aria-checked') === 'true' ? 0 : -1;
    for (const note of annotations) if (!note.doc.shot) place(note);
  }

  // The page holds the view only after it opens, so a chat that never shows its changes pays nothing for them.
  function openPanel() {
    if (!root.isConnected) document.getElementById('documents').append(root);
    panels.openReview(root,docs.map(doc => diffText(doc.changes)).join('\n\n'),'Changes');
    refresh();
  }
  function prepare(note) {
    if (panels.currentPane() !== root.id) openPanel();
    drawing.reach(note);
    if (!note.strokes) return true;
    note.target.scrollIntoView({block:'nearest'});
    return false;
  }
  function bring({doc,target}) {
    if (doc.shot) return target.scrollIntoView({block:'nearest'});
    if (only && only !== doc) showOnly(doc);
    doc.element.open = true;
    const gap = target.closest('.code-gap');
    if (gap) gap.open = true;
    target.scrollIntoView({block:'center'});
  }
  function setSplit(value) {
    if (split === value) return;
    close();
    const top = docs.find(doc => doc.element.getBoundingClientRect().bottom > page.getBoundingClientRect().top + 40);
    const offset = top && top.element.offsetTop - page.scrollTop;
    split = options.splitDiff = value;
    // A tree next to the diff stays there if the window has the room.
    if (value) panels.widen(treePlace.beside() && !treeBox.hidden ? treeRoom(true) : SPLIT_WIDTH);
    else panels.narrow();
    draw();
    refresh();
    if (top) page.scrollTop = top.element.offsetTop - Math.min(offset,0);
    treePlace.place();
    save();
  }
  views.onclick = event => {
    const view = event.target.closest('button')?.dataset.view;
    if (view) setSplit(view === 'split');
  };
  views.onkeydown = event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    setSplit(!split);
    views.querySelector('[aria-checked=true]').focus();
  };

  const treePlace = require('files/tree-place')({root,toggle,box:treeBox,tree:() => tree,options,name:'fileTree',save,
    room:() => treeRoom(split),offered:() => docs.length > 1,before:() => follow()});

  // The file at the top of the page is the current one. A short file at the end cannot get to the top,
  // so a jump keeps its file until the page scrolls again.
  let current, jumped, only;
  function follow() {
    if (only) return setCurrent(only);
    if (jumped?.top === page.scrollTop) return;
    jumped = null;
    setCurrent(docs.findLast(doc => doc.element.offsetTop <= page.scrollTop + 8) || docs[0]);
  }
  function setCurrent(doc) {
    current = doc;
    tree.mark(doc?.changes);
    const at = docs.indexOf(doc);
    stepper.children[0].disabled = at <= 0;
    stepper.children[1].disabled = at === docs.length - 1;
    toggle.children[1].textContent = !docs.length ? 'No changes' : only ? `${at + 1} of ${docs.length}` : counted(docs.length,'file');
  }
  function jump(doc) {
    doc.element.open = true;
    page.scrollTop = doc.element.offsetTop;
    jumped = {top:page.scrollTop};
    setCurrent(doc);
  }
  function drawTotal() {
    const sum = {added:0,removed:0};
    for (const {diff} of only ? [only] : docs) {sum.added += diff.added;sum.removed += diff.removed}
    if (docs.length) find('.files-total').innerHTML = changeCount(sum);
  }
  // The page shows one file, or all of them again with this file in the same place.
  function showOnly(doc) {
    const last = only, passed = last && page.scrollTop - last.element.offsetTop;
    close();
    only = doc;
    for (const entry of docs) entry.element.hidden = !!doc && entry !== doc;
    drawTotal();
    tree.choose(doc?.changes);
    if (doc) {
      doc.element.open = true;
      page.scrollTop = 0;
      setCurrent(doc);
    } else if (last) {
      page.scrollTop = last.element.offsetTop + passed;
      jumped = {top:page.scrollTop};
      setCurrent(last);
    } else {
      page.scrollTop = 0;
      follow();
    }
  }
  function choose(edit) {
    showOnly(docs.find(doc => doc.changes === edit));
    treePlace.chosen(page);
  }
  page.onscroll = follow;
  stepper.onclick = event => {
    const step = event.target.closest('button')?.dataset.step;
    if (step) (only ? showOnly : jump)(docs[docs.indexOf(current) + Number(step)]);
  };

  function heat(row) {
    page.querySelectorAll('.hot').forEach(element => element.classList.remove('hot'));
    const doc = docOf(row), block = doc?.blocks.find(rows => rows.some(({index}) => index === Number(row.dataset.row)));
    if (block) for (const element of rowsAt(doc,block.map(({index}) => index))) element.classList.add('hot');
  }
  page.onpointerover = event => {if (!event.buttons) heat(event.target.closest('.code-row'))};
  page.onpointerleave = () => heat(null);

  for (const doc of docs) {
    doc.element = document.createElement('details');
    doc.element.className = 'changed-file action-row';
    doc.element.open = true;
    doc.element.innerHTML = layout.head(doc) + '<div class="changed-code"></div>';
    page.append(doc.element);
  }
  setCurrent(docs[0]);
  toggle.disabled = stepper.hidden = docs.length < 2;
  toggle.lastElementChild.hidden = docs.length < 2;
  drawTotal();
  drawing.show();
  views.hidden = !docs.length;
  if (!docs.length) page.innerHTML = '<p class="no-changes">The agent has not changed any files yet.</p>';
  draw();
  for (const mark of feedback.documents.entries()) {
    if (mark.artifact === sheet.name) {
      annotations.push(Object.assign(findPlace(sheet,mark),{mark}));
      continue;
    }
    const doc = mark.anchor?.rows && !mark.anchor.file && docs.find(({name}) => name === mark.artifact);
    if (doc) annotations.push(Object.assign(noteAt(doc,mark.anchor),{mark,text:mark.sent ? '' : mark.comment}));
  }
  refresh();
  panels.offer({name:'Changes',icon:'changes',facts:docs.length ? counted(docs.length,'file') : '',open:openPanel});
  return {...notes,picture:() => null};
};
