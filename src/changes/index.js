// Changes: the diff of all files in the side panel. A comment belongs to a block of changes, to lines or to words.
// The comments are those of all views (contents/index.js).
const {scopeOf,codeOf} = require('changes/lines');
const {rowsOf,createTree} = require('files/tree');
const {findPlace} = require('contents/places');
const {findRows,settle,waitFor} = require('changes/places');
const SPLIT_WIDTH = 760;
// The head of a file stays at the top of the page, over its lines.
const HEAD_ROOM = 34;
// The least width of the panel that has room for the tree next to the diff.
const treeRoom = split => split ? 980 : 660;

// A short wait shows nothing, so the panel does not flicker.
const PATIENCE_MS = 300;

/** `files` are the changes of the sample project. A real chat has `disk` in their place, and the view follows it (changes/source.js). */
module.exports = function startChanges({files = [],disk,options,save,panels,contents,composerIcon,textIcon,steps,openWith}) {
  const {editDiff,diffText,changeCount,fileName,counted,fileFate,esc} = steps;
  const layout = require('changes/layout')(steps);

  const root = document.createElement('section');
  root.id = 'docChanges';
  root.hidden = true;
  root.setAttribute('aria-label','Changes');
  root.innerHTML = `<div class="review-head"><div class="review-bar">
    <button type="button" class="files-toggle icon-button" aria-expanded="false" title="File tree" aria-label="File tree">${composerIcon('folder')}</button>
    <span class="files-count"></span>
    <div class="file-steps button-plate" role="group" aria-label="Files">
      <button data-step="-1" title="Previous file" aria-label="Previous file">${textIcon('send')}</button>
      <button data-step="1" title="Next file" aria-label="Next file">${textIcon('send')}</button>
    </div>
    <span class="files-total"></span>
    <div class="diff-view button-plate" role="radiogroup" aria-label="View">
      <button role="radio" data-view="unified" title="One column">Unified</button>
      <button role="radio" data-view="split" title="Old and new side by side">Split</button>
    </div>
  </div></div>
  <div class="changes-view"><nav class="file-tree" aria-label="File tree" hidden></nav>
    <div class="review-stage"><div class="review-page diff-page" tabindex="0" aria-label="Changed files"><p class="no-changes" role="status" hidden></p></div></div></div>`;
  const find = selector => root.querySelector(selector);
  const page = find('.diff-page'), toggle = find('.files-toggle'), stepper = find('.file-steps'), views = find('.diff-view'),empty = find('.no-changes');
  let split = options.splitDiff === true && !require('phone/index').isPhone;

  // The diff has the order of the tree.
  let rows = rowsOf([]), docs = [];
  // The folder of the changes, if the chat works in a worktree of its own.
  let worktree;
  const inWorktree = () => worktree ? ` in ${fileName(worktree)}` : '';
  // A drawing belongs to the page as a whole, because the screen can show several files. The lines take the selected text (line-notes.js).
  const sheet = {name:'Changes',page};
  const comments = contents.add({root,stage:find('.review-stage'),current:() => sheet,takesText:false,
    isShown:() => panels.currentPane() === root.id,bring,
    open(note) {
      if (panels.currentPane() !== root.id) openPanel();
      if (!note.waiting) return;
      const {mark} = note;
      source.look().then(() => {
        const found = annotations.find(entry => entry.mark === mark && !entry.waiting);
        if (found) show(found,true);
      });
      return false;
    },
    changed() {
      restore();
      refresh();
      count();
      comments.show();
    },
    repaint:count});
  function count() {
    tree.counts(edit => annotations.filter(note => note.doc.name === edit.path).length);
  }
  const {notes,drawing} = comments;
  sheet.shots = drawing;
  const {annotations,show,close,refresh} = notes;
  const treeBox = find('.file-tree');
  const tree = createTree({element:treeBox,rows,show:choose,leave:() => treePlace.leave(),composerIcon,fileFate,esc});
  openWith.rows(treeBox,tree,file => fileFate(file) === 'deleted',disk && (row => disk.find(worktree ? `${worktree}/${row.path}` : row.path)));
  const docOf = element => docs.find(doc => doc.element === element?.closest('.changed-file'));
  const {rowsAt,place,noteAt,create} = require('changes/line-notes')({page,docOf,fileName,notes,anchor:{changes:true},pressed(event) {
    const button = event.target.closest('.change-note'), doc = docOf(button);
    if (button) create(doc,{rows:doc.blocks[button.dataset.block].map(({index}) => index)});
    return !!button;
  }});

  function drawFile(doc) {
    const note = layout.noteOf(doc.changes),box = doc.element.querySelector('.changed-code');
    if (note) return void (box.innerHTML = `<p class="file-note">${note}</p>`);
    // A new or a deleted file has only one side.
    const twoSides = split && doc.diff.added > 0 && doc.diff.removed > 0 || split && doc.diff.rows.some(row => row.kind === 'same');
    box.innerHTML = layout.html(doc.diff.rows,twoSides);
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
  function markView() {
    for (const button of views.children) {
      const isChosen = (button.dataset.view === 'split') === split;
      button.setAttribute('aria-checked',String(isChosen));
      button.tabIndex = isChosen ? 0 : -1;
    }
  }
  function draw() {
    for (const doc of docs) drawFile(doc);
    markView();
    for (const note of annotations) if (note.place && !note.lost && !note.waiting) place(note);
  }

  panels.addToSearch({name:'Changes',owns:key => key === root.id,read:() => !document.getElementById('tab-' + root.id) ? [] : docs.map(doc => ({
    name:fileName(doc.name),note:'Changes',icon:'changes',lines:() => diffText(doc.changes).split('\n'),
    open() {
      openPanel();
      if (only) showOnly(null);
      doc.element.open = true;
    }}))});
  // The page holds the view only after it opens, so a chat that never shows its changes pays nothing for them.
  function openPanel() {
    if (!root.isConnected) document.getElementById('documents').append(root);
    panels.openReview(root,disk ? '' : docs.map(doc => diffText(doc.changes)).join('\n\n'),'Changes','changes',undefined,{by:'changes'});
    refresh();
  }
  function bring({doc,target,lost}) {
    if (lost) return;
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
    const words = !docs.length ? isKnown ? 'No changes' : 'Changes' : only ? `${at + 1} of ${docs.length}` : counted(docs.length,'file');
    find('.files-count').textContent = words + inWorktree();
    find('.files-count').title = worktree ?? '';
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

  function addDoc(name) {
    const element = document.createElement('details');
    element.className = 'changed-file action-row';
    element.open = true;
    return {name,takesMany:true,page,element};
  }
  function fillDoc(doc,edit) {
    const diff = edit.after === undefined ? {rows:[],added:edit.added ?? 0,removed:edit.removed ?? 0} : editDiff(edit);
    Object.assign(doc,{changes:edit,diff,blocks:layout.blocksOf(diff.rows),answer:edit.answer});
    doc.element.innerHTML = layout.head(doc) + '<div class="changed-code"></div>';
    drawFile(doc);
  }
  // A row of the tree that says the same as before keeps its element, so the focus and the folded folders stay.
  function keepRows(next) {
    const looksOf = row => [row.path,!!row.folder,row.name,row.parents.length,row.file && fileFate(row.file)].join('\n');
    const old = new Map(rows.map(row => [looksOf(row),row]));
    for (const row of next) {
      const {element,open} = old.get(looksOf(row)) ?? {};
      if (element) Object.assign(row,{element,open});
    }
    return next;
  }
  /** The place of a line, to find it again in the new diff: {doc, mark}. */
  const lineAt = element => {
    const doc = docOf(element),row = doc.diff.rows[element.dataset.row];
    return {doc,mark:{anchor:{rows:[row.index]},code:codeOf([row]),quote:''}};
  };
  function elementAt({doc,mark}) {
    const spot = docs.includes(doc) && findRows(doc.diff.rows,mark);
    return spot && rowsAt(doc,spot.rows)[0];
  }
  /** Keeps what the user reads at its place, and the unfolded lines open, while run() draws. */
  function holdPlace(run) {
    const edge = page.getBoundingClientRect().top + HEAD_ROOM,top = page.scrollTop;
    const file = top > 0 ? docs.find(({element}) => element.getBoundingClientRect().bottom > edge) : undefined;
    const row = [...file?.element.querySelectorAll('.code-row') ?? []]
      .find(element => element.getBoundingClientRect().bottom > edge && element.checkVisibility());
    const line = row && lineAt(row),before = row?.getBoundingClientRect().top,fileTop = file?.element.getBoundingClientRect().top;
    // A change next to a gap takes lines from its edge, so any of three lines tells which one it is.
    const open = [...page.querySelectorAll('.code-gap[open]')].flatMap(gap => {
      const lines = gap.querySelectorAll('.code-row');
      return [0,lines.length >> 1,lines.length - 1].map(at => lineAt(lines[at]));
    });
    run();
    for (const place of open) {
      const gap = elementAt(place)?.closest('.code-gap');
      if (gap) gap.open = true;
    }
    const same = line && elementAt(line),now = same?.checkVisibility() ? same : docs.includes(file) && file.element;
    if (now) page.scrollTop += now.getBoundingClientRect().top - (now === same ? before : fileTop);
    if (jumped) jumped = {top:page.scrollTop};
  }
  /** Shows these changes. problem: why there are none. folder: the worktree that has them. */
  function setFiles(edits,problem,folder) {
    worktree = folder;
    const known = new Map(docs.map(doc => [doc.name,doc])),changed = new Set();
    holdPlace(() => {
      rows = keepRows(rowsOf(edits));
      docs = rows.filter(row => row.file).map(({file:edit}) => {
        const doc = known.get(edit.path) ?? addDoc(edit.path);
        if (doc.changes === edit) return doc;
        changed.add(doc);
        fillDoc(doc,edit);
        return doc;
      });
      for (const doc of known.values()) if (!docs.includes(doc)) doc.element.remove();
      // An element that moves loses its place, so only new ones go in.
      docs.forEach((doc,index) => {
        const next = index ? docs[index - 1].element.nextSibling : empty.nextSibling;
        if (next !== doc.element) page.insertBefore(doc.element,next);
      });
      if (!docs.includes(only)) only = null;
      for (const doc of docs) doc.element.hidden = !!only && doc !== only;
    });
    tree.setRows(rows);
    tree.choose(only?.changes);
    for (const note of annotations) {
      const doc = docs.find(({name}) => name === note.doc.name);
      if (note.waiting || note.lost && !note.lost.shot || note.place && (!doc || changed.has(doc))) settle(note,doc,{noteAt,documents:notes.documents,page});
    }
    clearTimeout(slow);
    isRead = true;
    isKnown = !problem;
    empty.hidden = !!docs.length;
    empty.textContent = problem || (worktree ? `The folder ${fileName(worktree)} has no uncommitted changes.` : disk ? 'This folder has no uncommitted changes.' : 'The agent has not changed any files yet.');
    facts.facts = docs.length ? counted(docs.length,'file') : '';
    refreshHead();
    refresh();
  }
  function refreshHead() {
    toggle.hidden = stepper.hidden = docs.length < 2;
    views.hidden = !docs.length;
    find('.files-total').hidden = !docs.length;
    drawTotal();
    current = undefined;
    follow();
    treePlace.place();
    comments.show();
  }
  function restore() {
    for (const mark of notes.documents.entries()) {
      if (mark.artifact === sheet.name) {
        annotations.push(Object.assign(findPlace(sheet,mark),{mark}));
        continue;
      }
      if (source && mark.anchor?.changes) {
        const note = waitFor(mark,{page,fileName});
        annotations.push(isRead ? settle(note,docs.find(({name}) => name === mark.artifact),{noteAt,documents:notes.documents,page}) : note);
        continue;
      }
      const doc = mark.anchor?.rows && !mark.anchor.file && docs.find(({name}) => name === mark.artifact);
      if (doc) annotations.push(Object.assign(noteAt(doc,mark.anchor),{mark,text:mark.sent ? '' : mark.comment}));
    }
  }
  const facts = {name:'Changes',icon:'changes',facts:'',open:openPanel};
  let isRead = false,isKnown = false,slow;
  // A press can be the start of a comment. The lines must not go away below it.
  let isPressed = false;
  page.addEventListener('pointerdown',() => {isPressed = true},true);
  for (const type of ['pointerup','pointercancel']) window.addEventListener(type,() => {isPressed = false},true);
  const isShown = () => root.isConnected && panels.currentPane() === root.id;
  const source = disk && require('changes/source')({disk,isShown,show:setFiles,mayShow:() => !isPressed && !notes.active(),
    needs:path => annotations.some(note => note.doc.name === path)});
  if (source) {
    page.addEventListener('click',event => {
      if (event.target.closest('.file-note button')) source.reveal(docOf(event.target).name);
    });
    // A hidden view has no size.
    new ResizeObserver(() => {
      if (!isShown()) return;
      if (!isRead) slow ??= setTimeout(() => {
        empty.textContent = 'Loading…';
        empty.hidden = false;
      },PATIENCE_MS);
      source.look();
    }).observe(root);
  } else setFiles(files);
  markView();
  restore();
  refresh();
  panels.offer(facts);
  panels.returns('changes',openPanel);
  return {...notes,picture:() => null};
};
