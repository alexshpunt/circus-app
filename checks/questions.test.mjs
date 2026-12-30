// The questions of all chats as text and as one list: what is open, in which order, and what the agent gets back.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';

const FOLDER = new URL('../src/built-in/questions/',import.meta.url),loaded = new Map();
// The files are scripts for the page, and Node would read them as modules.
function load(name) {
  if (!loaded.has(name)) {
    const module = {exports:{}};
    loaded.set(name,module);
    new Function('module','exports','require',readFileSync(new URL(name + '.js',FOLDER),'utf8'))(module,module.exports,file => load(file.slice(2)));
  }
  return loaded.get(name).exports;
}
const {findBlocks,parseQuestion,buildMessage,findAnswer,toRow} = load('text'),createStore = load('store');

const block = (lines, info = '') => ['```question' + info,...[lines].flat(),'```'].join('\n');
const agent = (text, time = '09:00') => ({from_user:false,id:'m' + time,text,time}),user = (text, time = '09:05') => ({from_user:true,text,time});

/**
 * Opens the store on these chats: {id: [message]}. Messages can be added later, and tell() says what changed.
 * later: gets the answers of the machine as functions, for a slow one. entries: what the chats keep about dismissed questions.
 */
function openStore(chats, {write = async () => {},kept = new Map(),changed = () => {},later,wayFrom,entries = {},addEntry = async (chat, _, data) => {(entries[chat] ??= []).push(data)}} = {}) {
  let tell,changedOutside;
  const store = createStore({changed,wayFrom,storage:{watch(run) {changedOutside = run},get:key => kept.get(key),set:(key, value) => value === undefined ? kept.delete(key) : kept.set(key,structuredClone(value))},
    chats:{list:() => Object.keys(chats),watch(run) {tell = run},write,addEntry,
      describe:id => ({name:id}),
      findBlocks(_, run, ids) {
        const found = ids.map(chat => ({chat,messages:chats[chat],entries:[...entries[chat] ?? []]}));
        if (later) later.push(() => run(found));
        else run(found);
      }}});
  store.read();
  return {store,kept,changedOutside:key => changedOutside(key),tell:ids => tell(ids),prompts:() => store.groups().map(({questions}) => questions.map(({prompt}) => prompt))};
}

test('a question is a block with an end, outside of other blocks',() => {
  const text = ['Two ways.',block('Which one?'),'More.','````markdown',block('An example?'),'````',block('Which one?',' background'),'```question','Not ready'].join('\n');
  assert.deepEqual(findBlocks(text).map(({source,info,number}) => [source,info,number]),[['Which one?','',0],['Which one?','background',1]]);
  // The text above has the example, but not the question before it.
  assert.deepEqual(findBlocks(text).map(({before}) => before),['Two ways.',['Two ways.','More.','````markdown',block('An example?'),'````'].join('\n')]);
});

test('the lines of a block are the question, its facts and its options',() => {
  assert.deepEqual(parseQuestion('When?\nUrgent: the release\nFor now: Sunday\nContext: a.md\nContext: b.md\nContext: a.md\n- [ ] Now | fast (recommended)\n- [ ] Later'),{
    prompt:'When?',multi:true,urgent:'the release',now:'Sunday',files:['a.md','b.md'],
    options:[{label:'Now',about:'fast',recommended:true},{label:'Later',about:'',recommended:false}]
  });
});

test('each answer comes back from the message that has it',() => {
  const questions = [{prompt:'Which?'},{prompt:'Why?'},{prompt:'When?'}],none = {picked:[],text:'',files:[],comments:[],skip:false};
  const message = buildMessage(questions,[{...none,picked:['A'],text:'One.\n\n**Bold** words'},none,{...none,skip:true}]);
  assert.equal(message,'**Which?** A — One.\n\n**Bold** words\n\n**When?** Not needed');
  assert.deepEqual(questions.map(question => findAnswer(question,message,questions)),['A — One.\n\n**Bold** words',undefined,'Not needed']);
});

test('an answer with a picture is found in the stored message, which has no pictures',() => {
  const questions = [{prompt:'Which?'},{prompt:'Why?'}];
  // The host joins the texts around a picture.
  assert.deepEqual(questions.map(question => findAnswer(question,'**Which?****Why?** Faster',questions)),['','Faster']);
  assert.deepEqual(questions.map(question => findAnswer(question,'**Which?** A**Why?** Faster',questions)),['A','Faster']);
  assert.equal(findAnswer(questions[0],'> **Which?** is unclear\n\nExplain **Which?**'),undefined);
  assert.deepEqual(['','![Attachment](attachment:a1)','A\n\n![Attachment](attachment:a1)'].map(toRow),['A picture','A picture','A']);
});

test('a comment alone is an answer',() => {
  assert.equal(buildMessage([{prompt:'Which?'}],[{picked:[],text:'',files:[],comments:[{}],skip:false,words:'> plan.md\n\nToo long'}]),'**Which?** \n\n> plan.md\n\nToo long');
});

test('a question stays until its answer, and one that the user passed by waits for nobody and goes last',() => {
  const chats = {a:[agent([block(['Now?','Urgent: the release']),block('Some day?',' background')].join('\n'))]},{store,tell} = openStore(chats);
  const levels = () => store.groups().map(({level,questions:[{prompt}]}) => [prompt,store.levels[level]]);
  assert.deepEqual(levels(),[['Now?','Urgent'],['Some day?','When you have time']]);
  chats.a.push(user('Something else'));
  tell(['a']);
  assert.deepEqual(levels(),[['Some day?','When you have time'],['Now?','When you have time']]);
  chats.a.push(user('**Some day?** Yes'));
  tell(['a']);
  assert.deepEqual(levels(),[['Now?','When you have time']]);
  chats.a.push(user('**Now?** No'));
  tell(['a']);
  assert.deepEqual([levels(),store.closedOf('a').map(({answer}) => answer)],[[],['No','Yes']]);
});

test('a background question calls the user also after other messages, until its answer or until it is cleared',() => {
  const chats = {a:[agent([block('Now?'),block('Some day?',' background')].join('\n'))]},{store,tell} = openStore(chats);
  const calling = () => store.groups().filter(store.calls).map(({questions:[{prompt}]}) => prompt);
  assert.deepEqual(calling(),['Now?','Some day?']);
  chats.a.push(user('Something else'));
  tell(['a']);
  assert.deepEqual(calling(),['Some day?']);
  const undo = store.clearGroups(store.groups().filter(store.calls));
  assert.deepEqual(calling(),[]);
  undo();
  chats.a.push(user('**Some day?** Yes'));
  tell(['a']);
  assert.deepEqual(calling(),[]);
});

test('the urgent ones go first, then those that wait, then the older ones',() => {
  const {prompts} = openStore({
    a:[agent(block('Later?',' background'),'08:00'),agent(block(['Quick?','Urgent: the release'],' background'),'09:30')],
    b:[agent(block('Second?') + '\n' + block('Third?'),'09:10')],c:[agent(block('First?'),'09:00')]
  });
  assert.deepEqual(prompts(),[['Quick?'],['First?'],['Second?','Third?'],['Later?']]);
});

test('an answer that did not arrive stays, and the next try sends it',async () => {
  let isBroken = true;
  const got = [],{store,prompts} = openStore({a:[agent(block(['Which?','- A','- B']))]},{async write(chat, text) {
    if (isBroken) throw new Error('No connection');
    got.push([chat,text]);
  }});
  const [{questions:[question]}] = store.groups();
  store.pick(question,1);
  await store.send(question);
  assert.deepEqual([store.faultOf(question),store.wordsOf(question),prompts()],['No connection','B',[['Which?']]]);
  isBroken = false;
  await store.send(question);
  assert.deepEqual([got,prompts()],[[['a','**Which?** B']],[]]);
  // The chat has the question, but not yet the message with the answer.
  store.read();
  assert.deepEqual([prompts(),store.closedOf('a')[0].answer],[[],'B']);
});

test('the chat stays while the user has other questions in it',async () => {
  const places = [],chats = {a:[agent([block('Now?'),block('Name?',' background'),block('Color?',' background')].join('\n'))]};
  const {store,tell} = openStore(chats,{async write(chat, text, {stays}) {
    places.push([text,stays]);
    chats[chat].push(user(text));
  }});
  async function answer(prompt) {
    const [question] = store.groups().flatMap(({questions}) => questions).filter(question => question.prompt === prompt);
    store.change(question,{text:'Yes'});
    await store.send(question);
    tell(['a']);
  }
  await answer('Name?');
  // The answer before it does not drop the ordinary question.
  await answer('Color?');
  await answer('Now?');
  assert.deepEqual(places,[['**Name?** Yes',true],['**Color?** Yes',true],['**Now?** Yes',false]]);
  // The user wrote something else, so this question does not hold the chat.
  chats.a.push(agent([block('Old?'),block('New?',' background')].join('\n')),user('Something else'));
  tell(['a']);
  await answer('New?');
  assert.deepEqual(places.at(-1),['**New?** Yes',false]);
});

test('the user goes on when the answer arrived or waits for the agent, and only from the form',async () => {
  let way = [];
  const chats = {a:['One?','Two?','Three?'].map((prompt, number) => agent(block(prompt,' background'),'09:0' + number))};
  let write = async () => {};
  const {store} = openStore(chats,{write:(...message) => write(...message),wayFrom:({prompt}) => () => way.push(prompt)});
  const [one,two,three] = store.groups().flatMap(({questions}) => questions);
  for (const question of [one,two,three]) store.change(question,{text:'Yes'});
  write = async () => {throw new Error('No connection')};
  await store.send(one);
  assert.deepEqual(way,[],'an error keeps the user at the form');
  const {promise,resolve} = Promise.withResolvers();
  write = (chat, text, {queued}) => {
    queued();
    return promise;
  };
  const sending = store.send(one);
  await new Promise(setImmediate);
  assert.deepEqual([way,store.isSending(one)],[['One?'],true],'the agent works, and the answer waits');
  resolve();
  await sending;
  assert.deepEqual(way,['One?'],'only once');
  write = async () => {};
  await store.send(two,undefined,() => false);
  assert.deepEqual(way,['One?'],'the user is somewhere else');
  await store.send(three);
  assert.deepEqual(way,['One?','Three?']);
});

test('all answers go also when a message ends the questions meanwhile',async () => {
  const got = [],chats = {a:[agent([block('Which?'),block('Why?')].join('\n'))]};
  const {store,tell} = openStore(chats,{async write(_, message) {got.push(message)}}),[group] = store.groups();
  group.questions.forEach(question => store.change(question,{text:'Yes'}));
  await store.send(group.questions[0],async () => {
    chats.a.push(user('Something else'));
    tell(['a']);
    return {};
  });
  assert.deepEqual(got,['**Which?** Yes\n\n**Why?** Yes']);
});

test('each question of a message goes alone until all have an answer, and then they go together',async () => {
  const got = [],chats = {a:[agent([block('One?'),block('Two?',' background'),block('Three?'),block('Four?')].join('\n')),agent(block('Other?'),'09:01')]};
  const {store,tell,prompts} = openStore(chats,{async write(chat, message) {
    got.push(message);
    chats[chat].push(user(message));
  }});
  const find = name => store.groups().flatMap(({questions}) => questions).find(({prompt}) => prompt === name),batch = name => store.batchOf(find(name)).map(({prompt}) => prompt);
  store.change(find('One?'),{text:'1'});
  store.change(find('Three?'),{text:'3'});
  assert.deepEqual(batch('One?'),['One?']);
  await store.send(find('Four?'));
  assert.deepEqual(got,[],'without an answer nothing goes');
  const four = find('Four?');
  await store.send(find('One?'));
  tell(['a']);
  assert.deepEqual([got,prompts()],[['**One?** 1'],[['Three?','Four?'],['Other?'],['Two?']]]);
  assert.ok(store.groups().every(store.calls),'the others still wait for the user');
  assert.equal(find('Four?'),four,'their forms stay as they are');
  store.change(find('Four?'),{text:'4'});
  assert.deepEqual(batch('Four?'),['Four?'],'the background question has no answer');
  store.change(find('Two?'),{text:'2'});
  for (const name of ['Two?','Three?','Four?']) assert.deepEqual(batch(name),['Two?','Three?','Four?']);
  await store.send(find('Four?'));
  tell(['a']);
  assert.deepEqual([got.at(-1),prompts()],['**Two?** 2\n\n**Three?** 3\n\n**Four?** 4',[['Other?']]]);
});

test('answers on their way do not go twice, and an error of all stands where the user sent them',async () => {
  const {promise,reject} = Promise.withResolvers(),got = [];
  const {store} = openStore({a:[agent(['One?','Two?','Three?'].map(prompt => block(prompt)).join('\n'))]},{write(_, message) {
    got.push(message);
    return promise;
  }});
  const [one,two,three] = store.groups()[0].questions;
  store.change(one,{text:'1'});
  const first = store.send(one);
  store.change(two,{text:'2'});
  store.change(three,{text:'3'});
  assert.deepEqual(store.leftOf(store.groups()[0]),[two,three]);
  const second = store.send(three);
  await store.send(two);
  await new Promise(setImmediate);
  assert.deepEqual(got,['**One?** 1','**Two?** 2\n\n**Three?** 3']);
  reject(new Error('No connection'));
  await Promise.all([first,second]);
  assert.deepEqual([one,two,three].map(store.faultOf),['No connection',undefined,'No connection']);
  assert.deepEqual(store.batchOf(two),[one,two,three]);
});

test('the same question later in the chat is a new one',async () => {
  const chats = {a:[agent(block('Go on?'),'09:00')]},{store,tell,prompts} = openStore(chats);
  store.change(store.groups()[0].questions[0],{text:'Yes'});
  await store.send(store.groups()[0].questions[0]);
  chats.a.push(user('**Go on?** Yes'),agent(block('Go on?'),'09:10'));
  tell(['a']);
  assert.deepEqual([prompts(),store.wordsOf(store.groups()[0].questions[0])],[[['Go on?']],'']);
});

test('an error of an answer does not come back with the same question',async () => {
  const chats = {a:[agent(block('Go on?'),'09:00')]},{store,tell} = openStore(chats,{async write() {throw new Error('No connection')}});
  store.change(store.groups()[0].questions[0],{text:'Yes'});
  await store.send(store.groups()[0].questions[0]);
  chats.a.push(user('Wait'));
  tell(['a']);
  chats.a.push(agent(block('Go on?'),'09:10'));
  tell(['a']);
  assert.equal(store.faultOf(store.groups()[0].questions[0]),undefined);
});

test('a background question that the agent asks again is one question',() => {
  const {prompts} = openStore({a:[agent(block('Which?',' background'),'09:00'),agent(block('Which?',' background'),'09:10')]});
  assert.deepEqual(prompts(),[['Which?']]);
});

test('a question that the user passed by keeps what they began, and its answer still goes',async () => {
  const got = [],chats = {a:[agent([block(['Which?','- A','- B']),block('Why?')].join('\n'))]};
  const {store,tell,prompts} = openStore(chats,{async write(_, message) {got.push(message)}});
  store.change(store.groups()[0].questions[0],{text:'Perhaps'});
  chats.a.push(user('Something else'));
  tell(['a']);
  const [group] = store.groups();
  assert.deepEqual([prompts(),store.wordsOf(group.questions[0])],[[['Which?','Why?']],'Perhaps']);
  store.change(group.questions[1],{text:'So'});
  await store.send(group.questions[1]);
  assert.deepEqual([got,prompts()],[['**Which?** Perhaps\n\n**Why?** So'],[]]);
});

test('a cleared question is over until the user opens it again',() => {
  const chats = {a:[agent(block('Which?')),user('Wait')]},{store,prompts} = openStore(chats),[[question]] = store.groups().map(({questions}) => questions);
  const undo = store.clear([question]);
  assert.deepEqual([prompts(),store.listOf('a'),store.closedOf('a').map(({answer}) => answer)],[[],[],['No answer']]);
  undo();
  assert.deepEqual(prompts(),[['Which?']]);
  store.clear([question]);
  store.reopen(store.closedOf('a')[0].question);
  assert.deepEqual([prompts(),store.closedOf('a')],[[['Which?']],[]]);
});

test('whole groups of several chats leave the Inbox without a word to the agents, and come back together',() => {
  const chats = {a:[agent([block('Which?'),block('Why?')].join('\n'))],b:[agent(block('Later?',' background'))],c:[agent(block('Old?')),user('Wait')]};
  const {store,prompts,kept} = openStore(chats),before = prompts();
  const undo = store.clearGroups(store.groups());
  assert.deepEqual([prompts(),store.closedOf('a').map(({answer}) => answer)],[[],['No answer','No answer']]);
  assert.deepEqual(openStore(chats,{kept}).prompts(),[],'also after a restart');
  undo();
  assert.deepEqual(prompts(),before);
});

test('a question that the agent asked again is once in the list, with its last state',() => {
  const chats = {a:[agent(block('Go on?'),'09:00'),user('Wait'),agent(block('Go on?'),'09:10'),agent(block('Go on?'),'09:20')]};
  const {store,tell,prompts} = openStore(chats);
  assert.deepEqual([prompts(),store.closedOf('a')],[[['Go on?']],[]]);
  chats.a.push(user('**Go on?** Yes'));
  tell(['a']);
  assert.deepEqual(store.closedOf('a').map(({answer}) => answer),['Yes']);
});

test('cleared questions leave the list, also after a restart, and later ones come into it',() => {
  const chats = {a:[agent([block('One?'),block('Later?',' background')].join('\n'),'09:00'),user('**One?** Yes')]},{store,kept} = openStore(chats);
  const listed = store => store.listOf('a').map(({question}) => question.prompt);
  const undo = store.clear(store.listOf('a').map(({question}) => question));
  assert.deepEqual([listed(store),store.closedOf('a').length],[[],1]);
  undo();
  assert.deepEqual(listed(store),['One?']);
  store.clear(store.listOf('a').map(({question}) => question));
  // It is from the same message, but it was still open.
  chats.a.push(user('**Later?** No'));
  assert.deepEqual(listed(openStore(chats,{kept}).store),['Later?']);
});

test('a machine that answers slowly still shows its questions, and an old answer does not come back',() => {
  const later = [],chats = {a:[agent(block('First?',' background'))]},{tell,prompts} = openStore(chats,{later});
  chats.a = [agent(block('Second?',' background'))];
  tell(['a']);
  later[0]();
  assert.deepEqual(prompts(),[['First?']]);
  later[1]();
  later[0]();
  assert.deepEqual(prompts(),[['Second?']]);
});

test('nothing is drawn again while an agent only writes',() => {
  let changes = 0;
  const {tell} = openStore({a:[agent(block('Which?'))]},{changed() {changes++}});
  tell(['a']);
  const before = changes;
  tell(['a']);
  assert.equal(changes,before);
});

test('a line that starts with code in it opens no block',() => {
  assert.deepEqual(findBlocks('```npm test``` runs all.\n' + block('Now?')).map(({source}) => source),['Now?']);
});

test('what the user began comes back after a restart, and a chat in the archive has no open question',() => {
  const chats = {a:[agent(block('Which?'))]},{store,kept,tell,prompts} = openStore(chats);
  store.change(store.groups()[0].questions[0],{text:'Perhaps'});
  const next = openStore(chats,{kept}).store;
  assert.equal(next.wordsOf(next.groups()[0].questions[0]),'Perhaps');
  delete chats.a;
  tell([]);
  assert.deepEqual(prompts(),[]);
});

test('an export has the questions, links and quotes as data and as a text',() => {
  const {dataOf,markdownOf,jsonOf,nameIn,fits} = load('lists'),groups = [{kind:'question',name:'Questions'},{kind:'link',name:'Links'},{kind:'quote',name:'Quotes'}];
  const asked = {prompt:'Which way?',options:[{label:'Ledger'},{label:'Webhook'}]};
  const parts = dataOf(groups,[
    {kind:'question',question:asked,answer:'Webhook\n\nIt is faster',state:'closed'},{kind:'question',question:{prompt:'Which color?',options:[]},answer:undefined,state:'answered'},
    {kind:'link',title:'a [b]',url:'https://example.com/',said:'Read a [b].',id:'x',answer:'m1'}]);
  assert.deepEqual(parts.map(({name}) => name),['Questions','Links'],'an empty kind goes');
  assert.deepEqual(JSON.parse(jsonOf(parts,true)),{questions:[{question:'Which way?',answer:'Webhook\n\nIt is faster',options:['Ledger','Webhook']},{question:'Which color?',answer:null}],
    links:[{title:'a [b]',url:'https://example.com/',said:'Read a [b].'}]});
  assert.deepEqual(Object.keys(JSON.parse(jsonOf(parts.slice(1),true))),['links'],'the names stay when all has one kind');
  assert.ok(Array.isArray(JSON.parse(jsonOf(parts.slice(1)))));
  assert.equal(markdownOf(parts),'## Questions\n\n- **Which way?**\n\n  Webhook\n  \n  It is faster\n\n- **Which color?**\n\n  Open\n\n## Links\n\n- [a \\[b\\]](https://example.com/): Read a [b].\n');
  assert.equal(markdownOf(dataOf(groups,[{kind:'quote',path:'a.js',line:3,last:3},{kind:'quote',path:'b.js',line:3,last:9}])),'- a.js:3\n- b.js:3-9\n');
  assert.deepEqual(['./a/b.md','/home/ada/c.md','../d.md'].map(nameIn),['a/b.md','home/ada/c.md','d.md']);
  const choice = {kind:'question',question:asked,answer:'It is faster'};
  assert.deepEqual([['WHICH','ledger'],['faster'],['which','stripe'],[]].map(words => fits(choice,words)),[true,true,false,true]);
});

test('an answer and a clear of another window show at once',() => {
  const {store,kept,changedOutside,prompts} = openStore({a:[agent(block(['Which one?','- Red','- Blue']))]}),[group] = store.groups(),[question] = group.questions;
  store.skip(question);
  kept.set(question.key,{picked:['Blue'],text:'',skip:false});
  changedOutside(question.key);
  assert.deepEqual([store.answerOf(question).picked,store.answerOf(question).skip],[['Blue'],false]);
  kept.delete(question.key);
  changedOutside(question.key);
  assert.deepEqual(store.answerOf(question).picked,[]);
  kept.set(JSON.stringify(['cleared','a']),[question.id]);
  changedOutside(JSON.stringify(['cleared','a']));
  assert.deepEqual(prompts(),[]);
});

test('a question that its agent dismissed leaves all lists, and the user can still open it with what they began',async () => {
  const chats = {a:[agent([block('One?'),block('Two?')].join('\n')),agent(block('Later?',' background'),'09:01')]},entries = {};
  const {store,tell,prompts} = openStore(chats,{entries});
  store.change(store.groups()[0].questions[0],{text:'Perhaps'});
  entries.a = [{question:'m09:00#0',reason:'Not used'},{question:'m09:01#0'}];
  tell(['a']);
  assert.deepEqual([prompts(),store.listOf('a')],[[['Two?']],[]]);
  assert.deepEqual(store.closedOf('a').map(({question,answer,dismissal}) => [question.prompt,answer,dismissal.reason]),[['One?','No answer','Not used'],['Later?','No answer',undefined]]);
  assert.deepEqual(openStore(chats,{entries}).prompts(),[['Two?']],'also after a restart');

  await store.reopen(store.closedOf('a')[0].question);
  assert.deepEqual([prompts(),store.wordsOf(store.groups()[0].questions[0])],[[['One?','Two?']],'Perhaps']);
  tell(['a']);
  assert.deepEqual(prompts(),[['One?','Two?']]);
  // The same words later are a new question.
  chats.a.push(agent(block('Later?',' background'),'09:10'));
  tell(['a']);
  assert.deepEqual(prompts(),[['One?','Two?'],['Later?']]);
});

test('an answer wins over a dismissal, and a dismissed question stays closed when the chat does not keep the way back',async () => {
  const chats = {a:[agent(block('One?')),user('**One?** Yes'),agent(block('Two?'),'09:10')]},entries = {a:[{question:'m09:00#0'},{question:'m09:10#0'}]};
  const {store,prompts} = openStore(chats,{entries,async addEntry() {throw new Error('No connection')}});
  assert.deepEqual(store.closedOf('a').map(({answer}) => answer),['Yes','No answer']);
  await assert.rejects(store.reopen(store.closedOf('a')[1].question),/No connection/);
  assert.deepEqual(prompts(),[]);
});
