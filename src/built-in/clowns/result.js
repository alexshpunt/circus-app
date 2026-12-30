// The result of a routine in the chat of its clown: one row that starts no turn. It opens the run and the page of the routine.
const {rowHtml} = require('message/from-agent');
const TYPE = 'routine-result';
const WORDS = {failed:{word:'failed',bad:true},waiting:{word:'needs you'},done:{}};

/** storeOf(): the routines of the window, see sidebar/routines.js. show(routine): its page in the tab. */
module.exports = function addResults(circus, {storeOf,show}) {
  const {kit} = circus;
  circus.addToAnswers(TYPE,(box, {id,time,data}) => {
    const {routine,name,run,agent,session,state,important,text} = data,look = JSON.stringify(data);
    if (box.look === look) return;
    box.look = look;
    box.innerHTML = rowHtml({id:'routine-' + id,turn:'',step:'',name,icon:'timer',tip:'The result of the routine ' + name,
      message:{t:new Date(time).toTimeString().slice(0,8),...(important && state === 'done' ? {word:'important',good:true} : WORDS[state]),text:text ?? ''},
      buttons:`<button data-routine title="Open the routine ${kit.esc(name)}">${kit.textIcon('side')}</button><button data-run title="Open the chat of this run">${kit.goto}</button>`,
      body:text ? kit.markdown(text) : '<p>No text.</p>'});
    const press = (part, run) => {
      box.querySelector(part).onclick = event => {
        // The row must not unfold.
        event.preventDefault();
        event.stopPropagation();
        run();
      };
    };
    press('[data-routine]',() => {
      if (!storeOf()?.of(window.demo.projects.id())?.routines.some(({id}) => id === routine)) return kit.toast('This routine is not there any more.');
      show(routine);
    });
    press('[data-run]',() => storeOf()?.open(window.demo.projects.id(),{id:run,agent,session,routine}));
  });
};
module.exports.TYPE = TYPE;
