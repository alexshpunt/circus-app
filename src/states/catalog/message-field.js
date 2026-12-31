const atWork = open => async stage => {
  stage.work('retry','Find the slow query');
  await stage.see(['#chat','Find the slow query']);
  await open?.(stage);
};
const wait = async (stage, words) => {
  await stage.type('#input',words);
  await stage.key('Alt+Enter','#input');
  await stage.see(['#queued','' + words.slice(0,12)]);
};
module.exports = {place:'Message field',states:[
  {name:'Draft',open:({type}) => type('#input','Run the tests and tell me what failed.')},
  {name:'Draft with Markdown',open:({type}) => type('#input','# Plan\n\n- Read the **payment**\n- Test a retry\n\n```js\nawait pay(order);\n```')},
  {name:'Very long draft',open:({type}) => type('#input',Array(40).fill('Check each order of the last week.').join('\n'))},
  {name:'Agent works, the field steers it',open:atWork()},
  {name:'Agent works, a draft is typed',open:atWork(({type}) => type('#input','Focus on the orders'))},
  {name:'Messages wait for the end of the work',open:atWork(async stage => {
    await wait(stage,'Then run all tests and tell me what changed in the balance. '.repeat(4).trim());
    await wait(stage,'Third message');
  })},
  {name:'Waiting message is edited',open:atWork(async stage => {
    await wait(stage,'Then run all tests');
    await stage.press(['#queued button','Edit']);
  })},
  {name:'List of commands',open:({type}) => type('#input','/')},
  {name:'List of files',open:({type}) => type('#input','@')},
  {name:'No command has this name',open:({type}) => type('#input','/nothing-like-this')},
  {name:'Menu of the plus',open:({press}) => press(['button','Add'])},
  {name:'Emoji picker',open:({press}) => press(['button','Emoji'])},
  {name:'Choice of the model',open:({press}) => press(['button','claude-sonnet-5'])},
  {name:'Choice of the reasoning level',open:({press}) => press(['button','medium'])},
  {name:'New chat: choice of the agent',world:{selected:'new'},open:({press}) => press(['button','Pi'])},
  {name:'New chat: choice of the folder',world:{selected:'new'},open:({press}) => press(['button','~'])},
  {name:'New chat: choice of the computer',world:{selected:'new'},open:({press}) => press(['button','This computer'])},
  {name:'New chat: open a session',world:{selected:'new'},open:({press}) => press(['button','Open Session'])},
  {name:'Chat of the archive',world:({list}) => ({list:list().map(item => item.name === 'Shop' ? {...item,children:item.children.map(chat => chat.id === 'retry' ? {...chat,parked:true} : chat)} : item)})}
]};
