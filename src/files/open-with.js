// Open a file or a folder in another program: the button in the bar of Files and the menu of a row in a tree.
// The examples start no program and say what the product would open. For a file of a real chat, `system` does the work.
const ownColors = require('own-colors');

module.exports = function createOpenWith({Pop,ico,composerIcon,textIcon,chevron,esc,toast,copy,folder,system,more = () => []}) {
  const apps = require('files/apps')();
  // The buttons in the answers come and go, so nothing here keeps them.
  const buttons = new Set(),paints = new WeakMap();
  function paintAll() {
    for (const button of buttons) {
      const paint = paints.get(button.deref());
      if (paint) paint();
      else buttons.delete(button);
    }
  }
  const nameOf = path => path.split(/[\\/]/).filter(Boolean).at(-1) || path;
  // The default app has the sign of the file, because the file chooses it.
  const icon = name => name ? apps.logo(name) || composerIcon('window') : ownColors(composerIcon('file'));
  const row = (name,lead,run,more) => ({name,lead,run,...more});

  const project = target => ({name:nameOf(target?.project ?? folder()),path:target?.project ?? '',folder:true,editors:target?.editors});
  // The programs of a real file are only those that are installed.
  const appsFor = ({editors}) => apps.shown().filter(name => !system || editors?.includes(name));
  // Without its programs a file is on another machine. No program here can open it.
  const isNear = target => !system || !!target.editors;
  const ask = (action,{path,line},more) => system.file(action,{file:path,line,...more}).catch(error => toast(error.message));
  const targetOf = file => ({name:nameOf(file.path),path:file.path,...file.facts,
    kind:file.text !== undefined && !file.sheet || file.source ? 'code' : 'other'});
  // An editor opens a folder. The default app of a folder is File Explorer.
  function appOf(target) {
    const app = apps.chosen(target.folder ? 'code' : target.kind),mine = appsFor(target);
    return !app || mine.includes(app) ? app : mine[0] ?? '';
  }

  // Windows can have no program for a file. Then this editor opens it.
  const editorFor = target => appOf({...target,kind:'code'}) || appsFor(target)[0];

  function open(name,target) {
    if (system) return ask('open',target,name ? {app:name} : !target.folder && {editor:editorFor(target)});
    toast(`Prototype: ${name || (target.folder ? 'File Explorer' : 'the default app')} opens ${target.name}`);
  }
  function choose(name,target) {
    if (!target.folder) apps.choose(target.kind,name);
    open(name,target);
    paintAll();
  }
  function fullPath({path,project:found}) {
    if (found) return path;
    const base = folder(), slash = base.includes('\\') ? '\\' : '/';
    return path ? base.replace(/[\\/]$/,'') + slash + path.replaceAll('/',slash) : base;
  }

  function show(target) {
    if (system) ask(target.folder ? 'open' : 'show',target);
    else if (target.folder) open('File Explorer',target);
    else toast(`Prototype: File Explorer shows ${target.name}`);
  }
  const explorer = target => row(target.folder ? 'File Explorer' : 'Show in File Explorer',composerIcon('folder'),() => show(target));
  function rowsOf(target) {
    const chosen = appOf(target),path = row('Copy path',ico('copy'),() => copy(fullPath(target)));
    if (!isNear(target)) return [{head:target.name},path,...ownRows(target)];
    return [{head:target.name},
      ...appsFor(target).map(name => row(name,icon(name),() => choose(name,target),{current:name === chosen})),
      ...target.folder || target.runs ? [] : [row('Default app',icon(''),() => choose('',target),{key:system ? '' : 'Double-click',current:!chosen})],
      ...target.folder || !system ? [] : [row('Other program…',composerIcon('window'),() => ask('choose',target))],
      explorer(target),path,...ownRows(target)];
  }
  // The rows of extensions.
  function ownRows({path,folder}) {
    const rows = path && !folder ? more(path) : [];
    return rows.length ? [{sep:true},...rows.map(({name,icon,run}) => row(name,`<span class="ico" aria-hidden="true">${icon}</span>`,run))] : [];
  }
  // `place` is that of the popup: {anchor, align} below a button, {anchor, point} at the pointer.
  function menu(place,target) {
    if (!place.point && Pop.anchor === place.anchor) return Pop.close();
    const whole = project(target), editor = appOf(whole);
    const items = rowsOf(target);
    if (target.path && !target.folder && isNear(target)) items.push({sep:true},{head:'Project ' + whole.name},
      ...editor ? [row(editor,icon(editor),() => open(editor,whole))] : [],explorer(whole));
    if (!system) items.push({sep:true},row('Choose apps…',composerIcon('window'),() => settings(place,target)));
    Pop.open({...place,items,width:250,onPick:item => item.run()});
    if (!place.point) place.anchor.setAttribute('aria-expanded','true');
  }
  // Which programs the menu has. A press shows or hides one, and the list stays open.
  function settings(place,target,at) {
    Pop.open({...place,width:250,onPick:item => item.run(),items:[{head:'Apps in the menu'},
      ...apps.all().map(name => row(name,icon(name),() => {
        apps.toggle(name);
        paintAll();
        settings(place,target,name);
      },{key:apps.shown().includes(name) ? '✓' : ''})),
      {sep:true},row('Add app…',textIcon('plus'),() => add(() => menu(place,target)))]});
    if (!place.point) place.anchor.setAttribute('aria-expanded','true');
    if (at) Pop.highlight(Pop.items.findIndex(({name}) => name === at));
  }
  // The dialog of the system chooses any program.
  function add(done) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.exe,.lnk,.cmd,.bat';
    input.onchange = () => {
      const name = input.files[0]?.name.replace(/\.\w+$/,'').replace(/[_-]+/g,' ').trim();
      if (!name) return;
      apps.add(name[0].toUpperCase() + name.slice(1));
      done();
    };
    input.click();
  }

  return {
    // `file` gives the open file, or nothing for the whole project. Returns the function that paints the button.
    // `whole` gives what the machine knows about the project.
    button(plate,file,whole = () => undefined) {
      plate.innerHTML = `<button class="main-cell"></button><button class="menu-cell" aria-haspopup="menu" title="Open in…" aria-label="Open in…">${chevron()}</button>`;
      const [main,more] = plate.children, target = () => file() ? targetOf(file()) : {...project(),...whole()};
      function paint() {
        const now = target(), app = appOf(now);
        plate.hidden = !isNear(now);
        main.innerHTML = `${app || !now.folder ? icon(app) : composerIcon('folder')}<span>Open</span>`;
        main.title = `Open ${now.name} in ${app || (now.folder ? 'File Explorer' : 'the default app')}`;
        main.setAttribute('aria-label',main.title);
      }
      main.onclick = () => open(appOf(target()),target());
      more.onclick = () => menu({anchor:more,align:'right'},target());
      paints.set(plate,paint);
      buttons.add(new WeakRef(plate));
      return paint;
    },
    // The right button on a row of a tree. `gone` names the files that are no longer on the disk.
    // `find` asks the disk about a row.
    rows(box,tree,gone = () => false,find) {
      box.addEventListener('contextmenu',async event => {
        const row = tree.rowOf(event.target);
        if (!row || row.all) return;
        event.preventDefault();
        if (row.group || row.file && gone(row.file)) return;
        // The menu key has no pointer. Then the menu opens below the row.
        const point = event.button === 2 && {x:event.clientX,y:event.clientY};
        if (find) {
          const facts = await find(row).catch(() => null);
          if (facts) menu({anchor:row.element,point},row.file ? targetOf({...row.file,facts}) : {name:nameOf(row.path),...facts});
        } else menu({anchor:row.element,point},row.file ? targetOf(row.file) : {name:nameOf(row.path),path:row.path,folder:true});
      });
    },
    openDefault:file => open('',targetOf(file)),
    targetOf,menu,
    // As the wide part of the button: the program that the user chose last for this kind.
    openChosen:target => open(appOf(target),target)
  };
};
