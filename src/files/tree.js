// Files as a tree of folders, as in "Files changed" of GitHub. Changes and Files use it.
// A folder that holds only another folder shares its row with it: src/payments.
const {chevron} = require('chevron');

const signs = {
  new:['okc','New','<path d="M8 5v6M5 8h6"/>'],
  deleted:['errc','Deleted','<path d="M5 8h6"/>'],
  renamed:['','Renamed','<path d="M5 8h6M8.500 5.500 11 8l-2.500 2.500"/>'],
  edited:['','Edited','<path d="M8 4.500v4M6 6.500h4M6 11h4"/>']
};
function sign(fate) {
  const [color,word,drawing] = signs[fate] || signs.edited;
  return `<span class="file-sign ${color}" role="img" aria-label="${word}"><svg viewBox="0 0 16 16"><rect x="1.500" y="1.500" width="13" height="13" rx="2.500"/>${drawing}</svg></span>`;
}

const byName = ([a],[b]) => a.localeCompare(b);

// The rows from top to bottom: all files, then in each folder first its folders, then its files.
function rowsOf(files,{all = true} = {}) {
  const root = {folders:new Map(),files:[]};
  for (const file of files) {
    const parts = file.path.split('/'), name = parts.pop();
    let folder = root;
    for (const part of parts) {
      if (!folder.folders.has(part)) folder.folders.set(part,{folders:new Map(),files:[]});
      folder = folder.folders.get(part);
    }
    folder.files.push([name,file]);
  }
  const rows = all ? [{all:true,name:'All files',path:'All files',parents:[]}] : [];
  (function walk(folder,path,parents) {
    for (let [name,inner] of [...folder.folders].sort(byName)) {
      while (!inner.files.length && inner.folders.size === 1) {
        const [[next,only]] = inner.folders;
        name += '/' + next;
        inner = only;
      }
      const row = {folder:true,name,path:path + name,parents};
      rows.push(row);
      walk(inner,row.path + '/',[...parents,row]);
    }
    for (const [name,file] of folder.files.sort(byName)) rows.push({name,path:file.path,file,parents});
  })(root,'',[]);
  return rows;
}

// The documents of the agent stand above the project, in their own order.
function artifactRows(files) {
  if (!files.length) return [];
  const group = {folder:true,name:'Artifacts',path:'Artifacts',parents:[],open:true,group:true};
  return [group,...files.map(file => ({name:file.path,path:file.path,file,parents:[group]}))];
}

const ownColors = require('own-colors');
function rowHtml(row,{composerIcon,fileFate,esc,lookOf}) {
  const place = `role="treeitem" tabindex="-1" aria-level="${row.parents.length + 1}" style="--level:${row.parents.length}"`;
  if (row.all) return `<button class="tree-row" ${place}>${composerIcon('file')}<bdi>${esc(row.name)}</bdi></button>`;
  const look = row.file && !row.folder && lookOf?.(row.path);
  const folder = look && !row.within ? `<small class="tree-kind"><span>${esc(look.kind)}</span></small>` : row.within ? `<small>${esc(row.within)}</small>` : '';
  if (row.folder) return `<button class="tree-row" ${place} aria-expanded="true" title="${esc(row.title ?? row.path)}">${row.icon ?? composerIcon('folder')}<bdi>${esc(row.name)}</bdi>${chevron()}${folder}</button>`;
  return `<button class="tree-row" ${place} title="${esc(row.title ?? row.path)}">${look ? `<span class="ico" aria-hidden="true">${ownColors(look.icon)}</span>` : row.icon ? row.icon : fileFate ? sign(fileFate(row.file)) : ownColors(composerIcon('file'))}<bdi>${esc(look ? look.name : row.name)}</bdi>${folder}<span class="tree-notes" hidden>${composerIcon('prompt')}<span></span></span></button>`;
}

// `show` gets one file, or nothing for all of them. Without `fileFate` the files have no sign of a change.
// A row can bring its own `icon`, `title` and a note `within`. A folder with a `file` has a page, which
// opens while opensFolders() says so.
// `filters` are those of files/filters.js, and fileAt(path) gives the file for a path that they name.
// With `source` the rows come from a disk (files/disk-tree.js): each folder when it opens, and a search as a list of its own.
function createTree({element,rows,source,show,leave,composerIcon,fileFate,esc,label = 'Changed files',folded = false,opensFolders = () => true,filters,fileAt}) {
  element.innerHTML = `<div class="tree-head"><input class="pop-filter" placeholder="Filter files…" aria-label="Filter files" spellcheck="false"></div>
    <div class="tree-rows" role="tree" aria-label="${label}"></div>
    <p class="tree-empty" hidden></p>`;
  const [head,list,empty] = element.children,[filter] = head.children;
  // The page shows only the chosen file, or all of them. Then the current file is the one at its top.
  let currentFile, marked = false, chosenFile, countOf = () => 0;
  // The rows of a search on the disk stand in place of the tree.
  let found = null, search;
  // only: the name of the filter in use. It can come later than its name. kept: its rows, and works: what they show.
  let only,kept = null,works = '';
  const buttons = new Map();
  const base = () => kept || rows,view = () => found || base();
  // A file can stand in Artifacts and in the project. The row that the user pressed stands for it, else that of the project.
  let pressed;
  const inArtifacts = row => !!(row?.group || row?.parents[0]?.group);
  function rowFor(file) {
    if (!file) return view().find(row => row.all);
    return pressed?.file === file && view().includes(pressed) ? pressed : view().findLast(row => row.file === file);
  }
  const query = () => filter.value.trim().toLowerCase();

  /** Puts the rows of the tree or of the search into the list. Rows that were there keep their elements. */
  function fill() {
    const focused = view().find(row => row.element && row.element === document.activeElement),top = list.scrollTop;
    const fresh = view().filter(row => !row.element);
    const box = document.createElement('div');
    box.innerHTML = fresh.map(row => rowHtml(row,{composerIcon,fileFate,esc,lookOf:filters?.lookOf})).join('');
    [...box.children].forEach((child,index) => {
      fresh[index].element = child;
      fresh[index].look = lookKey(fresh[index]);
      fresh[index].open ??= !folded;
    });
    list.replaceChildren(...view().map(row => row.element));
    list.scrollTop = top;
    focused?.element.focus({preventScroll:true});
    showCounts();
  }
  const lookKey = ({file,folder,path}) => {
    const look = file && !folder && filters?.lookOf(path);
    return look ? look.name + look.kind : '';
  };
  /** The rows of a filter: its files in their folders, all of them open. */
  function rowsOfFilter(files) {
    const next = rowsOf(files.map(file => ({path:file.place ?? file.path,own:file.path})),{all:false});
    for (const row of next) {
      if (row.folder) row.open = true;
      else Object.assign(row,{path:row.file.own,file:fileAt(row.file.own)});
    }
    return next;
  }
  /** Extensions brought other filters, or their files changed. */
  function readFilters() {
    const all = filters.all(),filled = all.filter(({name,files}) => name === only || files()?.length),used = all.find(({name}) => name === only);
    for (const {name,icon} of filled) if (!buttons.has(name)) {
      const button = Object.assign(document.createElement('button'),{type:'button',className:'tree-only',innerHTML:ownColors(icon)});
      button.onclick = () => filterBy(only === name ? undefined : name);
      buttons.set(name,button);
    }
    for (const [name,button] of [...buttons]) if (!filled.some(own => own.name === name)) {
      button.remove();
      buttons.delete(name);
    }
    for (const [name,button] of buttons) {
      button.setAttribute('aria-pressed',String(name === only));
      button.title = name === only ? 'Show all files' : `Show only ${name.toLowerCase()}`;
      button.setAttribute('aria-label',`Show only ${name.toLowerCase()}`);
      if (!button.isConnected) head.append(button);
    }
    filter.placeholder = `Filter ${used ? used.name.toLowerCase() : 'files'}…`;
    filter.setAttribute('aria-label',filter.placeholder.slice(0,-1));
    const files = used?.files() ?? [],next = JSON.stringify(files.map(({icon,...file}) => file));
    if (!used) kept = null;
    else if (!kept || next !== works) kept = rowsOfFilter(files);
    works = next;
    if (kept) found = null;
    // A row with another look is drawn again.
    for (const row of [...rows,...found ?? []]) if (row.element && row.look !== lookKey(row)) row.element = undefined;
    fill();
    draw();
    if (used) paint()?.element.scrollIntoView({block:'nearest'});
  }
  function filterBy(name) {
    if (name === only) return;
    only = name;
    readFilters();
    if (!kept && chosenFile) reveal(chosenFile);
  }
  function draw() {
    const text = query();
    if (source && text && !kept) {
      search = source.search(text,draw);
      if (found !== search.rows) {
        found = search.rows;
        fill();
      }
      for (const row of found) row.shown = true;
      return finish(search.note);
    }
    if (found) {
      found = null;
      fill();
    }
    const matches = row => row.path.toLowerCase().includes(text);
    const rows = base();
    for (const row of rows) {
      // A search looks into folded folders too.
      row.shown = text ? !!row.file && matches(row) : row.parents.every(({open}) => open);
      if (row.folder) row.element.setAttribute('aria-expanded',String(!!text || row.open));
    }
    if (text) for (const row of rows) if (row.file && row.shown) for (const parent of row.parents) parent.shown = true;
    for (const row of rows) row.element.hidden = !row.shown;
    // The rows of Artifacts do not tell how the folder on the disk is.
    const note = kept ? filters.all().find(({name}) => name === only).note() : source?.note();
    finish(rows.some(row => row.shown && !(source && inArtifacts(row))) ? '' : text ? 'No files match' : note);
  }
  function finish(note) {
    empty.textContent = note || '';
    empty.hidden = !note;
    paint();
  }
  /** Opens the folders around a file. */
  function reveal(file) {
    const row = file && rowFor(file);
    if (folded) for (const parent of row?.parents || []) parent.open = true;
    draw();
    if (file && !(row === pressed && inArtifacts(row))) source?.reach(file);
  }
  /** Goes to a folder of the project: opens it and puts it at the top. Without a path, to the top of the tree. */
  async function goTo(path) {
    // Folders that hold only another folder share a row.
    const find = () => base().find(row => row.folder && !row.group && (row.path === path || row.path.startsWith(path + '/')));
    filter.value = '';
    if (path && kept && !find()) filterBy();
    if (path && !kept) await source?.reachFolder(path);
    const row = path ? find() : base()[0];
    if (path && row) for (const folder of [...row.parents,row]) folder.open = true;
    draw();
    row?.element.scrollIntoView({block:'start'});
    focusRow(row);
  }
  // In a folded folder the folder stands for its file.
  const seen = row => !row ? undefined : row.shown ? row : row.parents.find(({shown,open}) => shown && !open);
  function paint() {
    const spot = seen(marked && rowFor(currentFile)), picked = seen(rowFor(chosenFile));
    const stop = spot || view().find(({shown}) => shown);
    for (const row of view()) {
      row.element.toggleAttribute('aria-current',row === spot);
      row.element.setAttribute('aria-selected',String(row === picked));
      row.element.tabIndex = row === stop ? 0 : -1;
    }
    return spot;
  }
  function fold(row,open) {
    row.open = open;
    draw();
    if (open) source?.open(row);
  }
  const rowOf = target => view().find(row => row.element === target.closest('.tree-row'));
  const focusRow = row => row?.element.focus();
  function showCounts() {
    for (const {file,folder,element:row} of view()) {
      if (!file || folder) continue;
      const count = countOf(file), notes = row.lastElementChild;
      notes.hidden = !count;
      notes.lastElementChild.textContent = count;
      notes.title = `Annotations: ${count}`;
    }
  }

  filter.oninput = draw;
  list.onclick = event => {
    const row = rowOf(event.target);
    if (!row) return;
    if (row.file) pressed = row;
    if (row.all) show();
    // A folder with a page of its own: the first press shows the page, and the next one folds the folder.
    else if (row.folder && row.file && opensFolders()) {
      const isChosen = row.file === chosenFile;
      if (!isChosen) show(row.file);
      fold(row,isChosen ? !row.open : true);
    }
    // A second click on the chosen file brings all files back. A double click is one click.
    else if (row.file && !row.folder) event.detail > 1 || show(row.file === chosenFile && rows[0]?.all ? undefined : row.file);
    else if (!query()) fold(row,!row.open);
  };
  element.onkeydown = event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (!filter.value) return leave();
      filter.value = '';
      draw();
      return filter.focus();
    }
    const shown = view().filter(row => row.shown), row = rowOf(event.target);
    if (!row) {
      if (event.key === 'Enter' && !event.isComposing) {
        const first = shown.find(({file}) => file);
        if (first) show(first.file);
      } else if (event.key === 'ArrowDown') focusRow(shown[0]);
      else return;
      return event.preventDefault();
    }
    const at = shown.indexOf(row), searching = !!query();
    const next = {ArrowDown:shown[at + 1],ArrowUp:shown[at - 1] || filter,Home:shown[0],End:shown.at(-1)}[event.key];
    if (next) next === filter ? filter.focus() : focusRow(next);
    else if (event.key === 'ArrowRight' && row.folder && !searching) row.open ? focusRow(shown[at + 1]) : fold(row,true);
    else if (event.key === 'ArrowLeft') row.folder && row.open && !searching ? fold(row,false) : focusRow(row.parents.at(-1));
    else return;
    event.preventDefault();
  };
  fill();
  draw();
  if (filters) readFilters();

  return {
    readFilters,
    /** Shows only the files of this filter, or all without a name. The filter can come later. */
    filterBy,
    filteredBy:() => only,
    rowOf,goTo,
    /** The disk has other rows now. */
    setRows(next) {
      rows = next;
      if (!found && !kept) fill();
      draw();
    },
    // Marks the file that the page shows and keeps its row in view.
    mark(file) {
      if (marked && file === currentFile) return;
      marked = true;
      currentFile = file;
      paint()?.element.scrollIntoView({block:'nearest'});
    },
    choose(file) {
      chosenFile = file;
      reveal(file);
    },
    showCurrent:() => paint()?.element.scrollIntoView({block:'nearest'}),
    /** file: its row gets the focus, or the folder that hides it. Without it, the current row. */
    focus(file) {
      const row = seen(file && rowFor(file)) || paint() || view().find(({shown}) => shown);
      row ? focusRow(row) : filter.focus();
    },
    counts(count) {
      countOf = count;
      showCounts();
    }
  };
}

module.exports = {rowsOf,artifactRows,rowHtml,createTree};
