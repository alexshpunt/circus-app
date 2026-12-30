// The tab Resources: all that the agent showed, named and asked in this chat. A press opens it, or goes to its place in the chat.
const {create,button,drawing,fileName} = require('./dom');
const createExport = require('./export');
const createFound = require('./found');
const {KINDS} = require('./lists');
const {isAnswered,plain,toRow} = require('./text');

const ICONS = {question:'prompt',picture:'picture',file:'file',quote:'quote',link:'browser'};
// Files asks for its list every two seconds. After a failure the next try waits.
const RETRY_MS = 10_000;
const linesOf = ({line,last}) => line === last ? `line ${line}` : `lines ${line}–${last}`;

/** Puts these nodes into the box. A node that stays does not move, so it keeps its focus. */
function arrange(box, nodes) {
  for (const node of [...box.children]) if (!nodes.includes(node)) node.remove();
  nodes.forEach((node,index) => {
    if (box.children[index] !== node) box.insertBefore(node,box.children[index] ?? null);
  });
}

/** openFile(path, {line}): shows a file. goToQuestion(key): shows a question in the chat. Returns {paint()}. */
module.exports = function createResources(circus, {getStore,openFile,goToQuestion}) {
  const {kit,chat} = circus,find = createFound(circus);
  const tab = circus.addTab({name:'Resources',icon:'resources',open:() => {
    tab.open();
    paint();
    readOlder();
  },contents:searched}),{box} = tab;
  const list = create('div',{className:'ask-list'}),end = create('div',{className:'ask-older'});
  const empty = create('small',{textContent:'Nothing yet. Pictures, files, links and questions of this chat come here.'});
  // The rows that stand in the list: {id: {state, element}}.
  let rows = new Map();
  // The part of the chat that is not loaded: its texts, and where the next part ends.
  const older = {answers:[],before:undefined,isWhole:false,isAsked:false};
  // The way back after Clear, until the list has a newly answered question.
  let undo,isPlanned = false;

  function gotoButton(press) {
    const go = button('icon-button','',press,'Show in the chat');
    go.append(drawing(kit.goto));
    return create('span',{className:'ask-goto'},go);
  }
  /** Goes to the place where the agent named it last. */
  function goTo({answer,kind,path,url}) {
    const isIt = element => kind === 'link' ? element.href === url || element.getAttribute('href') === url :
      decodeURIComponent(element.dataset.path ?? element.getAttribute('href') ?? '').includes(path);
    chat.showAnswer(answer,row => [...row.querySelectorAll('.reply :is(.reply-embed,a[href])')].findLast(isIt))
      .then(isThere => {if (!isThere) kit.toast('This place is not in the chat any more')},error => kit.toast(error.message));
  }
  const rowOf = (main, ...actions) => create('div',{className:'ask-found'},main,...actions);
  const words = (name, note) => [create('span',{textContent:name}),...note ? [create('small',{textContent:note})] : []];

  function questionRow({question,answer,state}) {
    const row = button('view-row','',() => goToQuestion(question.key),'Show in the chat');
    row.append(...words(plain(question.prompt),state === 'open' ? 'Open' : state === 'answered' ? 'Not sent' : toRow(answer)));
    if (state !== 'closed') row.classList.add('is-open');
    return rowOf(row);
  }
  function linkRow(thing) {
    const link = create('a',{className:'view-row',href:thing.url,target:'_blank',rel:'noopener noreferrer',title:thing.url});
    link.append(...words(thing.title,new URL(thing.url).host.replace(/^www\./,'')));
    return rowOf(link,gotoButton(() => goTo(thing)));
  }
  function pictureRow(thing) {
    const picture = kit.file(thing.path),open = button('ask-picture','',() => openFile(thing.path),'Open ' + thing.path);
    // The name stands below, so the picture needs no header.
    picture.dataset.frame = 'none';
    open.append(picture,create('small',{textContent:fileName(thing.path)}));
    return rowOf(open,gotoButton(() => goTo(thing)));
  }
  function fileRow(thing) {
    const {path,kind,line} = thing,row = button('view-row','',() => openFile(path,{line}),path),folder = path.split('/').slice(0,-1).join('/');
    row.append(...words(fileName(path),kind === 'quote' ? linesOf(thing) : folder));
    return rowOf(row,gotoButton(() => goTo(thing)));
  }
  const DRAW = {question:questionRow,picture:pictureRow,file:fileRow,quote:fileRow,link:linkRow};

  // An open question first, and the newest of the others.
  function questions() {
    const store = getStore();
    if (!store) return [];
    const open = store.groupsOf(chat.id).flatMap(({questions}) => questions)
      .map(question => ({question,state:isAnswered(store.answerOf(question)) ? 'answered' : 'open'}));
    const closed = store.listOf(chat.id).toReversed().map(({question,answer}) => ({question,answer,state:'closed'}));
    return [...open,...closed].map(one => ({...one,kind:'question',id:`question ${one.question.id} ${one.state} ${one.answer}`}));
  }
  /** The loaded texts win: an answer can have changed since its part was read. */
  function answers() {
    const loaded = chat.answers(),known = new Set(loaded.map(({id}) => id));
    return [...older.answers.filter(({id}) => !known.has(id)),...loaded];
  }

  const clear = button('icon-button','',event => {
    // The button stands in the line that folds the card.
    event.preventDefault();
    const back = undo;
    undo = undefined;
    if (back) back();
    else undo = getStore().clear(getStore().listOf(chat.id).map(({question}) => question));
    paint();
  });
  const exporting = createExport(circus,{async read() {
    await readOlder();
    if (older.fault) throw new Error('The earlier part of the chat did not come');
    return things();
  }});
  const all = create('div',{className:'ask-all'},create('strong',{textContent:'All of this chat'}),exporting.button(KINDS));
  const cards = KINDS.map(group => {
    const {kind,name} = group,actions = [exporting.button([group]),...kind === 'question' ? [clear] : []];
    const card = kit.card({name,lead:create('span',{className:'ask-lead'},drawing(kit.icon(ICONS[kind]))),actions,isCarrier:true,open:true});
    card.element.classList.add('ask-of-' + kind);
    return {kind,...card};
  });
  function paintClear(things) {
    if (things.some(({state}) => state === 'closed')) undo = undefined;
    clear.hidden = !undo && !things.some(({state}) => state === 'closed');
    clear.title = undo ? 'Bring them back' : 'Clear the answered questions from this list. They stay in the chat';
    clear.replaceChildren(drawing(kit.icon(undo ? 'undo' : 'clear')));
  }
  const things = () => [...questions(),...find(answers())];
  function paintEnd() {
    if (older.reading) end.replaceChildren(create('small',{textContent:'Reading the earlier part of the chat…'}));
    else if (older.fault) end.replaceChildren(create('small',{textContent:'The earlier part of the chat did not come'}),button('minibtn','Try again',readOlder));
    else end.replaceChildren();
  }
  function paint() {
    if (!tab.isOpen()) return;
    const found = things(),next = new Map();
    for (const thing of found) next.set(thing.id,rows.get(thing.id) ?? DRAW[thing.kind](thing));
    rows = next;
    const shown = cards.filter(({kind,element,body,note}) => {
      const own = found.filter(thing => thing.kind === kind);
      arrange(body,own.map(({id}) => rows.get(id)));
      note(String(own.length));
      if (kind === 'question') paintClear(own);
      return own.length > 0 || kind === 'question' && undo;
    });
    paintEnd();
    arrange(list,[...shown.length ? [all,...shown.map(({element}) => element)] : [empty],end]);
  }
  /** Resolves when the whole chat is here, or after a fault. */
  async function readOlder() {
    // Before the first text is here, nobody knows where the older part ends.
    if (older.isWhole || !chat.answers().length) return;
    older.reading ??= readParts();
    paint();
    await older.reading;
  }
  async function readParts() {
    older.fault = false;
    try {
      while ((tab.isOpen() || older.isAsked) && !older.isWhole) {
        const part = await chat.readOlderAnswers(older.before);
        older.answers.unshift(...part.answers);
        older.before = part.before;
        older.isWhole = !part.before;
        paint();
      }
    } catch {
      older.fault = true;
    }
    older.reading = undefined;
    paint();
  }
  /** For the search of the side panel: all of the chat, also while the tab is closed. */
  async function searched() {
    older.isAsked = true;
    await readOlder();
    older.isAsked = false;
    if (older.fault) throw new Error('The earlier part of the chat did not come');
    return things().map(thing => {
      const {name} = KINDS.find(({kind}) => kind === thing.kind),group = {name,icon:ICONS[thing.kind]};
      if (thing.kind === 'question') return {group,name:plain(thing.question.prompt),note:thing.state === 'closed' ? toRow(thing.answer) : 'Open',open:() => goToQuestion(thing.question.key)};
      if (thing.kind === 'link') return {group,name:thing.title,note:thing.url,href:thing.url};
      const {path,line} = thing;
      return {group,name:fileName(path),note:thing.kind === 'quote' ? `${linesOf(thing)} · ${path}` : path.split('/').slice(0,-1).join('/'),open:() => openFile(path,{line})};
    });
  }
  // Files shows the same pictures and files as this tab, so it needs the earlier part of the chat too.
  let triedAt = 0;
  circus.addArtifacts(() => {
    if (!older.isWhole && !older.reading && Date.now() - triedAt > RETRY_MS) {
      triedAt = Date.now();
      older.isAsked = true;
      readOlder();
    }
    return find(answers()).filter(({kind}) => kind === 'picture' || kind === 'file').map(({path}) => path);
  });
  // An agent that writes changes its answer many times each second.
  circus.on('answers',() => {
    if (isPlanned || !tab.isOpen()) return;
    isPlanned = true;
    setTimeout(() => {
      isPlanned = false;
      paint();
      if (!older.fault) readOlder();
    },300);
  });
  box.classList.add('ask-user-tab');
  box.append(list);
  return {paint};
};
