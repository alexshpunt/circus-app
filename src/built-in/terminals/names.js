// The bar of the tab Terminals: a name for each terminal that runs, a button for one more, and a menu for those that ended.
const {nameOf,factsOf,hasFailed} = require('./text');

/**
 * act: {choose(id, takesFocus), menuOf(id), clear(), start(), end(id)}. end: the user closes one of their own.
 * Returns {bar, names, focus(), draw(list, current, isStarting)}. Circus puts the buttons of the comments at the end of the bar.
 */
module.exports = function createNames({kit,act}) {
  const make = (tag, properties, ...children) => {
    const node = Object.assign(document.createElement(tag),properties);
    node.append(...children);
    return node;
  };
  const {createTab,nameTab,chooseTab,followRow} = kit.tabs;
  const names = make('div',{className:'term-names tab-row'}),ended = make('button',{type:'button',className:'term-ended',title:'Terminals that ended'});
  const add = make('button',{type:'button',className:'icon-button',title:'Start a terminal of your own',innerHTML:kit.icon('plus')});
  const count = document.createTextNode('');
  names.setAttribute('role','tablist');
  names.setAttribute('aria-label','Terminals');
  // In a narrow panel the icon stands for the word.
  ended.innerHTML = kit.icon('terminal') + '<span><span class="term-word">Ended </span></span>' + kit.chevron();
  ended.querySelector('.term-word').after(count);
  const bar = make('div',{className:'review-bar tab-bar term-bar'},names,add,ended);
  add.setAttribute('aria-label',add.title);
  add.addEventListener('click',act.start);
  let over = [],drawn;
  const buttonOf = id => [...names.children].find(({dataset}) => dataset.id === id)?.firstElementChild;

  names.addEventListener('click',({target}) => {
    const id = target.closest('.tab')?.dataset.id;
    if (id && target.closest('.dismiss')) act.end(id);
    else if (id) act.choose(id,true);
  });
  // The middle button closes a terminal of the user, as it closes a tab. The agent still needs its own ones.
  names.addEventListener('mousedown',event => { if (event.button === 1) event.preventDefault(); });
  names.addEventListener('auxclick',event => {
    const id = event.button === 1 && event.target.closest('.tab')?.dataset.id;
    if (id) act.end(id);
  });
  names.addEventListener('contextmenu',event => {
    const tab = event.target.closest('.tab');
    if (!tab) return;
    event.preventDefault();
    event.stopPropagation();
    kit.menu({anchor:tab,point:{x:event.clientX,y:event.clientY},items:act.menuOf(tab.dataset.id),onPick:row => row.run()});
  });
  names.addEventListener('keydown',event => {
    const way = {ArrowLeft:-1,ArrowRight:1}[event.key];
    if (!way) return;
    event.preventDefault();
    const all = [...names.children],{id} = all[(all.indexOf(document.activeElement.closest('.tab')) + way + all.length) % all.length].dataset;
    act.choose(id,false);
    buttonOf(id)?.focus();
  });
  ended.addEventListener('click',() => kit.menu({anchor:ended,align:'right',onPick:row => row.run(),items:[
    ...over.map(terminal => ({name:nameOf(terminal),key:factsOf(terminal,kit.clock.now()),lead:kit.icon('terminal'),run:() => act.choose(terminal.id,true)})),
    {sep:true},
    {name:'Clear ended',lead:kit.icon('trash'),run:act.clear}
  ]}));

  followRow(names);
  return {
    bar,names,
    /** themes: the ids of the colors. The tab in use has those of its terminal. */
    dress(themes) { Object.assign(names.dataset,themes); },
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
        const {id,isRunning,command,isOwn} = terminal,isCurrent = id === current;
        // The agent still needs its own ones, so only those of the user have a cross.
        const node = createTab({closes:!!isOwn}),[button,dismiss] = node.children;
        nameTab(node,nameOf(terminal),isOwn ? kit.icon('terminal') : '');
        chooseTab(node,isCurrent);
        node.dataset.id = id;
        button.title = isOwn ? 'Your own terminal. The agent does not hear of it.' : command || nameOf(terminal);
        if (dismiss) dismiss.title = isRunning ? 'End this terminal' : 'Close';
        dismiss?.setAttribute('aria-label',dismiss.title);
        button.setAttribute('aria-label',nameOf(terminal) + (isOwn ? ', yours' : '') + (isRunning ? '' : hasFailed(terminal) ? ', failed' : ', ended'));
        return node;
      }));
      ended.hidden = !over.length;
      count.data = over.length;
      ended.setAttribute('aria-label','Ended ' + over.length);
      if (hadFocus) buttonOf(current)?.focus({preventScroll:true});
    }
  };
};
