// The page of one routine: its state, what it does and its last runs. Its words come from the clown.
const {create,button} = require('./dom');
const TELL = {all:'Every result',important:'Important results and failures',failures:'Only failures'};
const STATES = {failed:'Failed',waiting:'Needs you',running:'Running now',opening:'Starting…'};
const RUNS = 6;
const listOf = parts => new Intl.ListFormat('en').format(parts);

/** tools: from the tab. close(focus): back to the list, focus: the routine whose row gets the focus. Returns {element, focus(), paint()}. */
module.exports = function createPage({kit,agents}, store, clownId, {id,tools,close}) {
  const {liveRun,changedParts,schedule:{words,say}} = store;
  let showsAll = false,isDeleting = false;
  const state = create('span',{className:'page-state'}),origin = create('div',{className:'page-origin'}),changed = create('div',{className:'page-changed',role:'status'});
  const facts = create('dl',{className:'page-facts'}),acts = create('div',{className:'clown-acts'}),runs = create('div',{className:'page-runs'}),toggle = create('span');
  const back = button('icon-button','',() => close(id),'Back to the routines (Esc)'),heading = create('strong');
  back.innerHTML = kit.textIcon('back');
  back.ariaLabel = 'Back to the routines';
  const element = create('section',{className:'routine-page',onkeydown(event) {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    if (isDeleting) return askToDelete(false);
    close(id);
  }},create('div',{className:'page-top'},back,tools.icon(),heading,state),toggle,changed,facts,origin,acts,runs);

  /** One part of the routine: its icon and name, and below them what it says. */
  function fact(name, icon, text, note) {
    const mark = create('span',{className:'routine-icon'});
    mark.innerHTML = kit.icon(icon);
    return create('div',{},create('dt',{},mark,name),create('dd',{textContent:text}),...note ? [create('dd',{className:'page-note',textContent:note})] : []);
  }
  function act(key, name, press, title) {
    const one = button('minibtn',name,press,title);
    one.dataset.act = key;
    one.disabled = !!store.pending(id);
    return one;
  }
  function askToDelete(isOn) {
    isDeleting = isOn;
    paint();
    element.querySelector(`[data-act="${isOn ? 'keep' : 'delete'}"]`)?.focus();
  }
  function drawActs(routine, clown) {
    if (isDeleting) return acts.replaceChildren(create('span',{className:'page-ask',textContent:'Delete this routine? You cannot undo it. The chats of its runs stay in the history.'}),
      act('sure','Delete',() => tools.act(store.remove(id)),'Delete the routine'),act('keep','Keep',() => askToDelete(false),'Keep the routine (Esc)'));
    const run = act('run','Run now',() => tools.act(store.start(id)),'Start it once'),live = liveRun(routine);
    if (live) Object.assign(run,{disabled:true,title:live.state === 'waiting' ? 'Its last run waits for you' : 'It runs already'});
    acts.replaceChildren(run,act('tell','Change it in the chat',() => tools.tellClown('Change “' + routine.name + '”: '),'Tell ' + clown + ' in your words what to change'),
      act('delete','Delete',() => askToDelete(true),'Delete the routine'));
  }
  function drawEdit(routine, clown) {
    const {edit} = routine;
    const isMade = edit && !edit.before;
    origin.textContent = isMade ? edit.reason ? clown + ' made it by itself: ' + edit.reason : clown + ' made it, because you asked for it.' : '';
    if (!edit?.before) return changed.replaceChildren();
    const parts = changedParts(routine);
    changed.replaceChildren(create('span',{textContent:`${say(edit.at,Date.now()).replace(/^./,letter => letter.toUpperCase())} ${clown} changed ${parts.length ? listOf(parts) : 'it'}.${edit.reason ? ' ' + edit.reason : ''}`}),
      act('undo','Undo',() => tools.act(store.undo(id)),'Take the change back'));
  }
  function runRow(run) {
    const row = button('view-row clown-run is-' + run.state + (run.important ? ' is-important' : ''),'',() => tools.openRun(run),'Open the chat of this run');
    const note = STATES[run.state] ?? (run.important ? 'Important' : '');
    row.append(create('small',{textContent:say(run.at,Date.now()).replace(/^today at /,'')}),create('span',{textContent:tools.textOf(run)}),...note ? [create('small',{className:'clown-state',textContent:note})] : []);
    row.dataset.act = run.id;
    return row;
  }
  function drawRuns(routine) {
    const shown = showsAll ? routine.runs : routine.runs.slice(0,RUNS),rest = routine.runs.length - shown.length;
    runs.replaceChildren(create('h4',{className:'day-name',textContent:'Last runs'}),...shown.length ? shown.map(runRow) : [create('div',{className:'card-empty',textContent:'It has not run yet'})],
      ...rest ? [button('minibtn','Show ' + rest + ' more',() => {
        showsAll = true;
        paint();
        runs.children[RUNS + 1]?.focus();
      })] : []);
  }
  function paint() {
    const clown = store.of(clownId),routine = clown?.routines.find(one => one.id === id);
    if (!routine) return close();
    const held = element.contains(document.activeElement) && document.activeElement.dataset.act,{clean,model,level} = routine;
    heading.textContent = heading.title = routine.name;
    state.textContent = tools.stateOf(routine);
    state.classList.toggle('is-bad',routine.paused === 'failures');
    state.classList.toggle('needs',liveRun(routine)?.state === 'waiting');
    toggle.replaceChildren(...tools.toggle(routine,'Starts by itself'));
    drawEdit(routine,clown.name);
    facts.replaceChildren(fact('When','timer',words(routine.when)),
      fact('Do','prompt',routine.task,[clean ? 'It starts clean and gets only the task' : 'It knows this chat',model && agents.modelName(clown.agent,model),level].filter(Boolean).join(' · ')),
      fact('Tell me','inbox',TELL[routine.tell]));
    drawActs(routine,clown.name);
    drawRuns(routine);
    if (held) (element.querySelector(`[data-act="${CSS.escape(held)}"]:enabled`) ?? back).focus({preventScroll:true});
  }
  return {element,paint,focus:() => back.focus({preventScroll:true})};
};
