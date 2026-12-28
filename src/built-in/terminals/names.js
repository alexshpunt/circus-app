// The bar of the tab Terminals: a name for each terminal that runs, a button for one more, and a menu for those that ended.
const {nameOf,factsOf} = require('./text');

/**
 * act: {choose(id, takesFocus), menuOf(id), clear(), start(), end(id)}. end: the user closes one of their own. tools: the nodes at the end of the bar.
 * Returns {bar, names, focus(), draw(list, current, isStarting)}.
 */
module.exports = function createNames({kit,act,tools}) {
  const make = (tag, properties, ...children) => {
    const node = Object.assign(document.createElement(tag),properties);
    node.append(...children);
    return node;
  };
  const names = make('div',{className:'term-names'}),ended = make('button',{type:'button',className:'term-ended',title:'Terminals that ended'});
  const add = make('button',{type:'button',className:'icon-button',title:'Start a terminal of your own',innerHTML:kit.icon('plus')});
  const count = make('span');
  names.setAttribute('role','tablist');
  names.setAttribute('aria-label','Terminals');
  ended.append(count);
  ended.insertAdjacentHTML('beforeend',kit.chevron());
  const bar = make('div',{className:'review-bar term-bar'},names,add,ended,...tools);
  add.setAttribute('aria-label',add.title);
  add.addEventListener('click',act.start);
  let over = [],drawn;
  const buttonOf = id => [...names.children].find(({dataset}) => dataset.id === id);

  names.addEventListener('click',({target}) => {
    const id = target.closest('button')?.dataset.id;
    if (id) act.choose(id,true);
  });
  // The middle button closes a terminal of the user, as it closes a tab. The agent still needs its own ones.
  names.addEventListener('mousedown',event => { if (event.button === 1) event.preventDefault(); });
  names.addEventListener('auxclick',event => {
    const id = event.button === 1 && event.target.closest('button')?.dataset.id;
    if (id) act.end(id);
  });
  names.addEventListener('contextmenu',event => {
    const button = event.target.closest('button');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    kit.menu({anchor:button,point:{x:event.clientX,y:event.clientY},items:act.menuOf(button.dataset.id),onPick:row => row.run()});
  });
  names.addEventListener('keydown',event => {
    const way = {ArrowLeft:-1,ArrowRight:1}[event.key];
    if (!way) return;
    event.preventDefault();
    const all = [...names.children],{id} = all[(all.indexOf(document.activeElement) + way + all.length) % all.length].dataset;
    act.choose(id,false);
    buttonOf(id)?.focus();
  });
  ended.addEventListener('click',() => kit.menu({anchor:ended,align:'right',onPick:row => row.run(),items:[
    ...over.map(terminal => ({name:nameOf(terminal),key:factsOf(terminal,kit.clock.now()),lead:kit.icon('terminal'),run:() => act.choose(terminal.id,true)})),
    {sep:true},
    {name:'Clear ended',lead:kit.icon('trash'),run:act.clear}
  ]}));

  return {
    bar,names,
    focus:() => (names.querySelector('[aria-selected=true]') ?? add).focus(),
    // An ended one stands in the bar only while it shows. The others are in the menu, so that the bar stays short.
    draw(list, current, isStarting) {
      add.disabled = isStarting;
      over = list.filter(({isRunning}) => !isRunning);
      const shown = list.filter(({id,isRunning}) => isRunning || id === current);
      const key = JSON.stringify([shown.map(one => [one.id,nameOf(one),one.isRunning]),current,over.length]);
      if (key === drawn) return;
      drawn = key;
      const hadFocus = names.contains(document.activeElement);
      names.replaceChildren(...shown.map(terminal => {
        const {id,isRunning,exit,command,isOwn} = terminal,isCurrent = id === current;
        const node = make('button',{type:'button',className:isRunning ? '' : 'over',title:isOwn ? 'Your own terminal. The agent does not hear of it. The middle button ends it.' : command,tabIndex:isCurrent ? 0 : -1},make('span',{textContent:nameOf(terminal)}));
        if (isOwn) node.insertAdjacentHTML('afterbegin',kit.icon('terminal'));
        node.dataset.id = id;
        node.setAttribute('role','tab');
        node.setAttribute('aria-selected',isCurrent);
        node.setAttribute('aria-pressed',isCurrent);
        node.setAttribute('aria-label',nameOf(terminal) + (isOwn ? ', yours' : '') + (isRunning ? '' : exit ? ', failed' : ', ended'));
        return node;
      }));
      ended.hidden = !over.length;
      count.textContent = 'Ended ' + over.length;
      const own = buttonOf(current);
      own?.scrollIntoView({block:'nearest',inline:'nearest'});
      if (hadFocus) own?.focus({preventScroll:true});
    }
  };
};
