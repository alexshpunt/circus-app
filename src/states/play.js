// Runs in the page of the app before its own scripts, and opens one state in it. The page is the one of the product, and only
// what is outside of it is simulated: the Windows app, the agent host, the agents and the user.
const playWindow = require('window'),playHost = require('host'),world = require('world'),user = require('user'),{all} = require('catalog');
const WINDOW = 55;

/** Clears what the state before left. Only the panel of the states keeps its own data. */
function clearStorage() {
  sessionStorage.clear();
  for (const key of Object.keys(localStorage)) if (!key.startsWith('states.')) localStorage.removeItem(key);
}

/** Opens the state with this ID. Resolves when it is on the screen, and fails with what is missing. */
module.exports = async function play(id) {
  const state = all.find(one => one.id === id),given = {};
  if (!state) throw new Error('No such state: ' + id);
  window.isState = true;
  window.isPhone = !!state.phone;
  // A narrow state has the page in a part of its place.
  if (window.frameElement) frameElement.style.maxWidth = state.width ? state.width + 'px' : '';
  clearStorage();
  // A tip comes only in its own states.
  localStorage.setItem('circus.tips','{"isOn":false}');
  for (const [key,value] of Object.entries(state.stored ?? {})) localStorage.setItem(key,typeof value === 'string' ? value : JSON.stringify(value));
  Object.assign(given,{agents:world.agents(),talks:world.talks(),list:world.list(),selected:'retry',disks:{'':world.createDisk(world.SHOP,world.files)},extensions:[],pages:{}},
    typeof state.world === 'function' ? state.world(world) : state.world);
  window.answerDisk = async (machine, request) => {
    try {return {result:await given.disks[machine].answer(request)}} catch (error) {return {error:error.message}}
  };
  Object.assign(window,given.host);
  const start = {agents:true,pages:true,databases:true,system:'wsl',locks:false,...given.start};
  playWindow({start:{restore:given.list && world.restoreList(given.list,given.selected,WINDOW),id:WINDOW,...start}});
  // The window belongs to the real app also in a state.
  window.toHost = message => {
    const {type,id} = message;
    if (['minimize','toggle','drag','close'].includes(type)) parent.postMessage({fromState:message},'*');
    // The services of the Windows app that a state has: {type: message => result}. One that throws gives its error to the page.
    const serve = given.services?.[type];
    if (serve) Promise.resolve().then(() => serve(message)).then(result => window.fromApp({type,id,result}),error => window.fromApp({type,id,error:error.message}));
  };
  if (start.agents) playHost({reply:'The shop runs.',part:given.part,...given});
  // The host brings its own answers of some states after it.
  Object.assign(window,given.host);
  await user.until(() => window.hasStarted && user.find('iframe').some(frame => frame.contentWindow.demo?.projects),'the page of the app');
  const comes = start.agents && !given.host?.hostFails && !given.host?.silent?.['session/resume'];
  if (comes && given.talks[given.selected]?.length) await user.see('#chat .turn');
  await state.open?.({...user,world,page:window,host:window,
    /** The agent of the chat works from now on. */
    work(session, words = 'Run the tests') {
      window.tell(session,{sessionUpdate:'user_message',messageId:'work',content:world.text(words)});
      window.tell(session,{sessionUpdate:'state_update',state:'running'});
    },
    step:(session, fields) => window.tell(session,{sessionUpdate:'tool_call_update',status:'completed',...fields}),
    write:(session, words, messageId = 'said') => window.tell(session,{sessionUpdate:'agent_message',messageId,content:world.text(words)}),
    rest:(session, stopReason = 'end_turn') => window.tell(session,{sessionUpdate:'state_update',state:'idle',stopReason})
  });
};
