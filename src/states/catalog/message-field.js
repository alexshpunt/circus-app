const atWork = open => async stage => {
  stage.work('retry','Find the slow query');
  await stage.see(['#chat','Find the slow query']);
  await open?.(stage);
};
/** An agent whose messages wait in the agent host. */
const keeping = ({agents}) => ({agents:agents().map(agent => ({...agent,delivers:true,keeps:true,givesBack:true}))});
const tellQueue = ({host,see,world}, list, isPaused = false) => {
  host.ask('retry',{method:'_app.circus/outbox',params:{isPaused,prompts:list.map(([words,more], index) => ({requestId:'w' + index,prompt:world.text(words),delivery:'queue',isHeld:false,...more}))}});
  return see('#queued .queue-row');
};
const LONG = 'Then run all tests and tell me what changed in the balance. '.repeat(4).trim();
const ANSWER = '**Which orders first?**\n\nThe unpaid ones';
const queued = (name, list, last) => ({name,world:keeping,open:atWork(async stage => {
  await tellQueue(stage,list);
  await last?.(stage);
})});
const command = (name, source, description) => ({type:'command',name,description,_meta:{'app.circus/source':source}});
const COMMANDS = [command('skill:write-tests','skill','Use when you write tests.'),command('skill:fix-bug','skill','Use when you fix a bug.'),command('review','prompt','Review the last change.')];
const withCommands = ({agents}) => ({agents:agents().map(agent => ({...agent,commands:COMMANDS}))});

module.exports = {place:'Message field',states:[
  {name:'Draft',async open({type,key}) {
    const input = await type('#input','Run the tests.');
    input.dispatchEvent(new InputEvent('beforeinput',{inputType:'insertText',bubbles:true}));
    await type('#input','Run the tests and tell me what failed.');
    await key('Control+z','#input');
    await key('Control+Shift+z','#input');
    await key('Control+End','#input');
  }},
  {name:'Draft with Markdown',open:({type}) => type('#input','# Plan\n\n- Read the **payment**\n- Test a retry\n\n```js\nawait pay(order);\n```')},
  {name:'Very long draft',open:({type}) => type('#input',Array(40).fill('Check each order of the last week.').join('\n'))},
  {name:'Agent works, the field steers it',open:atWork()},
  {name:'Agent works, a draft is typed',open:atWork(({type}) => type('#input','Focus on the orders'))},
  queued('Messages wait for the end of the work',[[LONG],['Then the plates']]),
  queued('Message waits for the next step',[['Use the test database',{delivery:'steer'}],['Then the plates']]),
  {name:'Waiting messages are paused',about:'The user stopped the agent, so the messages wait for the user.',world:keeping,open:atWork(async stage => {
    stage.rest('retry','cancelled');
    await tellQueue(stage,[['Then run all tests'],['Then the plates']],true);
    await stage.see(['#queued','Waits for you']);
  })},
  queued('Waiting message is open',[[LONG]],({press}) => press('#queued .queue-text')),
  queued('Waiting message is edited',[['Then run all tests'],['Then the plates']],({press}) => press(['#queued button','Edit'])),
  queued('Waiting message is taken out',[['Then run all tests'],['Then the plates']],async ({press,see}) => {
    await press(['#queued button','Remove']);
    await see(['#queued','Message removed']);
  }),
  queued('Message waits for the edit in another window',[['Then run all tests',{isHeld:true}],['Then the plates']]),
  queued('Waiting answer to a question',[[ANSWER]],({see}) => see(['#queued .queue-kind','Answer to a question'])),
  {name:'Messages wait for the end of the compaction',world:keeping,open:atWork(async stage => {
    await tellQueue(stage,[['Then run all tests']]);
    stage.host.tell('retry',{sessionUpdate:'compaction_update',compactionId:'c1',status:'in_progress',_meta:{'app.circus/compactionReason':'threshold'}});
    await stage.see(['#queued','After compaction']);
  })},
  {name:'Menu of the plus with skills and prompts',world:withCommands,open:({press}) => press(['button','Add file, skill or prompt'])},
  {name:'Search for a skill',world:withCommands,async open({press}) {
    await press(['button','Add file, skill or prompt']);
    await press(['button,[role=menuitem],.pop-row','Skill']);
  }},
  {name:'Menu of the plus',open:({press}) => press(['button','Add file, skill or prompt'])},
  {name:'Emoji picker',open:({press}) => press(['button','Emoji'])},
  {name:'Choice of the model',open:({press}) => press(['button','Model (Ctrl+L)'])},
  {name:'Choice of the reasoning level',open:({press}) => press(['button','Reasoning (Shift+Tab)'])},
  {name:'New chat: choice of the agent',world:{selected:'new'},open:({press}) => press(['button','Pi'])},
  {name:'New chat: choice of the folder',world:{selected:'new'},async open({press,see,pause}) {
    // The new chat takes the focus when it is ready, and the menu closes without it.
    await pause(800);
    await press('#folder');
    await see('.folder-menu .pop-row');
  }},
  {name:'New chat: folders of the computer',world:{selected:'new'},async open({press,see}) {
    await press('#folder');
    await press(['button,[role=menuitem]','Choose Folder…']);
    await see('dialog[open]');
  }},
  {name:'New chat: choice of the computer',world:{selected:'new'},open:({press}) => press(['button','This computer'])},
  {name:'New chat: open a session',world:{selected:'new'},open:({press}) => press(['button','Open Session'])},
  {name:'Chat of the archive',world:({list}) => ({list:list().map(item => item.name === 'Shop' ? {...item,children:item.children.map(chat => chat.id === 'retry' ? {...chat,parked:true} : chat)} : item)})}
]};
