// The page next to the tree, and in Settings: the last changes, a part of the memory, a catalog or one record.
const {create,button,drawing,createActions} = require('memory/dom');
const {KINDS,WHATS,LINK,dayOf,dateOf,clockOf,nearDayOf} = require('memory/words');
const {createCard} = require('cards');
const {createBreadcrumbs} = require('breadcrumbs');

/** go(place). places: see memory/places.js. source(by, number): shows where this chat changed the record. */
module.exports = function createPages({chat,client,places,go,source,needs}) {
  const {to,GLOBAL,CLOWNS} = places,{icon} = needs;
  const line = (className, ...inside) => create('p',{className},...inside);
  const link = (text, title, press) => button('memory-link',text,title,press);
  /** A row that leads to a place: its name, a text below it and a note on the right. Without `press` it only tells. */
  function lead({sign,name,text,note,title,press}) {
    const row = press ? button('view-row memory-row','',title,press) : create('div',{className:'view-row memory-row is-plain',title}),words = create('span',{},create('strong',{textContent:name}));
    if (text) words.append(create('span',{textContent:text}));
    row.append(create('span',{className:'ico'},drawing(sign)),words,create('small',{textContent:note}));
    return row;
  }
  const isHere = by => !!by && by.session === chat().session && by.agent === chat().agent;
  /** Who did it: {name, sign}. A chat has its icon from the sidebar. */
  function whoIs(by) {
    if (!by) return {name:'you',sign:icon('person')};
    const found = needs.chatOf(by);
    return {name:isHere(by) ? 'this chat' : found?.name ?? 'a closed chat',sign:found?.icon ?? needs.agentIcon(by.agent)};
  }
  const cardOf = (name, sign, rows) => {
    const card = createCard({name,lead:create('span',{className:'memory-lead'},drawing(icon(sign))),isCarrier:true,open:true});
    card.body.append(...rows);
    return card.element;
  };
  const heading = (text, sign) => create('h2',{className:'memory-title'},create('span',{className:'memory-lead'},drawing(sign)),text);
  function crumbs(catalog, isRecord) {
    const scope = catalog && places.scopeOf(catalog),way = createBreadcrumbs();
    way.element.classList.add('memory-crumbs');
    way.show(!catalog ? [] : [{name:places.nameOf(scope),icon:places.iconOf(scope),title:'Open this part of the memory',open:() => go(to.scope(scope))},
      ...isRecord ? [{name:catalog.name,icon:icon('folder'),title:'Open this catalog',open:() => go(to.catalog(catalog))}] : []]);
    return way.element;
  }
  const linksOf = ({text}) => [...text.matchAll(LINK)].map(([,number]) => Number(number));
  function textOf(record) {
    const box = needs.markdown(record.text),walker = document.createTreeWalker(box,NodeFilter.SHOW_TEXT),nodes = [];
    box.classList.add('memory-text');
    while (walker.nextNode()) if (!walker.currentNode.parentElement.closest('code')) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const parts = node.data.split(LINK);
      if (parts.length > 1) node.replaceWith(...parts.map((part, at) => {
        if (at % 2 === 0) return part;
        const target = client().get(Number(part));
        return target && !target.is_deleted ? link(target.name,target.summary,() => go(to.record(target.number))) : (target?.name ?? 'm' + part) + ' (deleted)';
      }));
    }
    return box;
  }
  function recordRow(record) {
    const {name,sign} = whoIs(record.from);
    return lead({sign,name:record.name,text:record.summary,note:KINDS[record.kind],title:'Open this record. It is from ' + name,press:() => go(to.record(record.number))});
  }

  function recent() {
    const shown = new Set(places.scopes().map(({id}) => id)),days = new Map();
    for (const step of client().steps()) {
      const catalog = client().catalog(step.now.catalog);
      if (catalog && !shown.has(places.scopeOf(catalog))) continue;
      const day = nearDayOf(step.time);
      if (!days.has(day)) days.set(day,[]);
      days.get(day).push(step);
    }
    return [heading('Recent changes',icon('history')),...days.size ? [...days].map(([day,steps]) => cardOf(day,'calendar',steps.map(step => {
      const {name,sign} = whoIs(step.by);
      return lead({sign,name:step.now.name,text:`${WHATS[step.what]} in ${places.pathOf(step.now.catalog)} by ${name}`,note:clockOf(step.time),title:step.now.summary,press:() => go(to.record(step.number))});
    }))) : [line('memory-quiet','No agent stored anything yet. Ask one to remember something.')]];
  }
  function scope({scope:id}) {
    const own = places.scopes().find(scope => scope.id === id),catalogs = places.catalogsOf(id);
    const about = id === GLOBAL ? 'What is useful in every project. All agents read this.'
      : id === CLOWNS ? 'The clowns in no project share these records. Other agents do not read them.'
      : own?.isPrivate ? 'This project is private, so only its own agents read these records. The menu of the project in the sidebar changes this.' : 'The agents of this project write here. Agents of unrelated projects do not read it.';
    return [heading(places.nameOf(id),own?.icon ?? icon('folder')),line('memory-quiet',about),
      ...catalogs.length ? catalogs.map(catalog => lead({sign:icon('folder'),name:catalog.name,text:catalog.description,note:String(places.recordsOf(catalog.id).length),title:'Open this catalog',press:() => go(to.catalog(catalog))}))
        : [line('memory-quiet','No records yet. Ask an agent to remember something.')]];
  }
  function catalog({catalog:id}) {
    const own = client().catalog(id),records = places.recordsOf(id);
    return [crumbs(own),heading(own?.name ?? 'Catalog',icon('folder')),...own ? [line('memory-quiet',own.description)] : [],
      ...records.length ? records.map(recordRow) : [line('memory-quiet','No records in this catalog.')]];
  }
  let actions = createActions(),acted;
  function record({number}) {
    const found = client().get(number);
    // A change that failed also draws the page again, and its reason stays.
    actions = createActions(acted === number ? actions.fault : undefined);
    acted = number;
    if (!found) return [line('memory-quiet','This record is not there any more.')];
    const {name,summary,kind,date,from,is_deleted:isDeleted} = found,own = client().catalog(found.catalog),steps = client().stepsOf(number);
    const head = [crumbs(own,true),heading(name,icon('file'))];
    const history = cardOf('History','history',steps.map(({what,by,before,now,time}) => {
      const who = whoIs(by),was = before && before.summary !== now.summary ? 'Before: ' + before.summary : before && before.catalog !== now.catalog ? 'From ' + places.pathOf(before.catalog) : '';
      return lead({sign:who.sign,name:`${WHATS[what]} by ${who.name}`,text:was,note:dayOf(time),title:!by ? 'You did this' : 'Show where it happened',press:by && (() => source(by,number))});
    }));
    if (isDeleted) {
      // Circus Core refuses each other change of a deleted record, so its last change is the one that deleted it.
      actions.add('minibtn','Undo','Bring the record back',() => client().undo(found));
      return [...head,line('memory-quiet','Deleted. No agent finds it any more.'),actions.fault,actions.row,history];
    }
    actions.add('minibtn','Delete','No agent finds it any more. You can undo this',() => client().remove(found));
    const who = whoIs(from),facts = line('memory-quiet',`m${number} · ${KINDS[kind]} · ${dateOf(date)} · from `,from && (isHere(from) || needs.chatOf(from)) ? link(who.name,isHere(from) ? 'Show where the agent stored it' : `Open the chat “${who.name}”`,() => source(from,number)) : who.name);
    const near = client().records().filter(one => one.number !== number && linksOf(one).includes(number));
    return [...head,line('memory-summary',summary),...found.text ? [textOf(found)] : [],facts,actions.fault,actions.row,
      ...near.length ? [cardOf('Records that link here','links',near.map(recordRow))] : [],history];
  }
  const pages = {recent,scope,catalog,record};
  /** What stands in place of a page as long as the memory is not here. */
  function missing() {
    const known = client(),phase = known.state(),words = {waiting:'Reading the memory…',old:'The Circus Core of this chat has no memory yet. It shows here after its update.',
      failed:'The memory did not come: ' + known.error()}[phase];
    return [create('p',{textContent:words,...phase === 'failed' && {role:'alert'}}),...phase === 'failed' ? [button('minibtn','Try again','Read the memory again',known.read)] : []];
  }
  /** Changes with everything that the page of this place shows. */
  function print({number}) {
    const known = client();
    // Each chat once, because the search for a chat goes through the whole sidebar.
    const authors = [...new Map(known.steps().filter(({by}) => by).map(({by}) => [by.agent + ' ' + by.session,by])).values()];
    return [known.records(),known.steps(),number && known.stepsOf(number),authors.map(by => needs.chatOf(by)?.name)];
  }
  return {
    missing,print,
    isActing:() => actions.isActing(),
    draw:place => pages[place.type](place),
    nameOf:place => place.type === 'recent' ? 'Recent changes' : place.type === 'scope' ? places.nameOf(place.scope) : place.type === 'catalog' ? client().catalog(place.catalog)?.name ?? 'Catalog' : client().get(place.number)?.name ?? 'Record'
  };
};
