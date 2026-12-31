const OVERLOADED = '529 {"type":"error","error":{"type":"overloaded_error","message":"The model is overloaded. Try again later."}}';
/** The agent works and tells these notices. */
const notices = (name, list, last) => ({name,async open(stage) {
  stage.work('retry');
  stage.step('retry',{toolCallId:'c1',name:'bash',kind:'execute',rawInput:{command:'npm test'}});
  for (const [severity,title,description] of list) stage.host.tell('retry',{sessionUpdate:'notice',severity,title,description});
  await stage.see('#chat .notice-row');
  await last?.(stage);
}});
/** The turn ends with this error. */
const fails = (name, message, code = -32603) => ({name,async open({work,step,host,see}) {
  work('retry');
  step('retry',{toolCallId:'c1',name:'bash',kind:'execute',rawInput:{command:'npm test'}});
  host.tell('retry',{sessionUpdate:'state_update',state:'idle',stopReason:'error',error:{code,message}});
  await see('#chat .turn:last-child');
}});
module.exports = {place:'Errors and notes',states:[
  notices('Error, warning and note between the steps',[['error','Extension failed: /home/ada/shop-notes/src/index.ts','No open tab.'],['error','Extension failed: /home/ada/shop-notes/src/index.ts','No open tab.'],['warning','Disk is almost full'],['info','Compacted session trimmed: 4 MB → 3 MB']]),
  notices('Note is open',[['error','Extension failed: /home/ada/shop-notes/src/index.ts','No open tab.']],({press}) => press('#chat .notice-row > summary')),
  notices('Model is overloaded, the agent tries again',[['warning','Trying again in 20 s, 1 of 2',OVERLOADED]]),
  notices('Second try runs now',[['warning','Trying again in 0 s, 2 of 2',OVERLOADED]]),
  {name:'Warning in the folded work',async open(stage) {
    await notices('',[['warning','Disk is almost full'],['error','Extension failed: notes','No open tab.']]).open(stage);
    stage.write('retry','Done.');
    stage.rest('retry');
    await stage.see(['#chat','Done.']);
  }},
  fails('Model did not answer',OVERLOADED),
  fails('Limit of the plan is reached','You reached your limit',-32003),
  fails('Login ended during the work','Authentication required',-32000),
  fails('Context is too long','prompt is too long: 210000 tokens > 200000 maximum'),
  fails('Unknown error with a long text','The request failed. '.repeat(30)),
  {name:'Message was not sent',about:'The message goes back to the field, and the reason shows for some seconds.',world:{host:{fails:'The agent is gone'}},async open({type,key,see}) {
    await type('#input','Run the tests');
    await key('Enter','#input');
    await see(['div','The agent is gone']);
  }},
  {name:'Agent does not answer',world:{host:{silent:{'session/prompt':true}}},async open({type,key,see}) {
    await type('#input','Run the tests');
    await key('Enter','#input');
    await see(['#chat','Run the tests']);
  }},
  {name:'Conversation did not load',world:{host:{silent:{'session/resume':'The file of the session is damaged'}},selected:'budget'},open:({pause}) => pause(500)},
  {name:'Conversation still loads',world:{talks:{},host:{silent:{'session/resume':true}},selected:'budget'},open:({pause}) => pause(900)},
  {name:'New chat did not start',world:{selected:'new',host:{startFails:'spawn pi ENOENT'}},async open({type,key,pause}) {
    await type('#input','Run the tests');
    await key('Enter','#input');
    await pause(600);
  }},
  {name:'New chat starts',world:{selected:'new',host:{silent:{'session/new':true}}},async open({type,key,pause}) {
    await type('#input','Run the tests');
    await key('Enter','#input');
    await pause(400);
  }},
  {name:'Connection to the agents is lost',async open({host,pause}) {
    host.fromApp({type:'agents',message:{op:'lost',text:'The agent host stopped.'}});
    await pause(300);
  }},
  {name:'Agents restarted during the work',async open({work,host,pause}) {
    work('retry');
    await pause(200);
    host.fromApp({type:'agents',message:{op:'restarted'}});
    await pause(300);
  }},
  {name:'No agent host on the computer',world:{start:{agents:false},host:{}},open:({pause}) => pause(300)}
]};
