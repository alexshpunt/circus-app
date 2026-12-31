// The Inbox with the questions of all chats, and the tab Resources with what the agent showed in one chat.
const FENCE = '`'.repeat(3);
const ask = (words, info = '', more = '') => FENCE + 'question' + info + '\n' + words + '\n- Yes | as in the plan (recommended)\n- No\n' + more + FENCE;
const LONG = 'Do we move the prices of all products in the old catalogue to the new table before the shop opens on Monday, or only those that somebody bought in the last year?';
const press = (...places) => async stage => {for (const place of places) await stage.press(place)};
const then = (...steps) => async stage => {for (const step of steps) await step(stage)};
const sees = (...place) => ({see}) => see(place);
const show = async stage => {
  await stage.press('#actToggle');
  await stage.press('#addPane');
  await stage.press(['#docNew .view-row','Resources']);
  await stage.see('.ask-list > *');
};

const asks = said => ({
  retry:[said(42,true,'Plan the payments'),said(41,false,'I looked at the bank.\n\n' + ask('Do we keep the old ledger?'))],
  budget:[said(90,true,'Split the money'),said(89,false,ask('Do we pay for ads?') + '\n\n' + ask('Do we move the server?'))],
  tiles:[said(600,true,'How much tile?'),said(599,false,ask('Do you want the blue tile?',' background','For now: I count the brown one.\n') + '\n\n' + ask('Do I order today?','','Urgent: The offer ends tonight.\n'))]
});
const inbox = (name, open, more) => ({name:'Inbox: ' + name,world:({said}) => ({talks:asks(said),...typeof more === 'function' ? more(said) : more}),async open(stage) {
  await stage.press(['button','Inbox']);
  await stage.see('.row .primary');
  await open?.(stage);
}});

const answer = async stage => {
  await stage.press(['#chat label,#chat button,#chat [role=radio]','Yes']);
  await stage.press(['#chat .mainbtn','Send answer']);
  await stage.press(['button','Inbox']);
};
const ALL = 'The logo:\n\n![Logo](logo.svg)\n\n![The payment](src/pay.js:4-6)\n\nSee [the readme](README.md), [the prices](prices.csv) and [the guide](https://www.example.org/guide).';
const resources = (name, answers, open, more) => ({name:'Resources: ' + name,world:world => ({talks:{retry:[world.said(5,true,'Show me the shop.'),...answers.map((words, n) => world.said(4 - n / 10,/^USER /.test(words),words.replace('USER ','')))]},...more}),async open(stage) {
  await show(stage);
  await open?.(stage);
}});
const answered = [ask('Which color? Brown?'),'USER **Which color? Brown?** Yes'];
const exporting = ['.ask-all button','Export everything of this chat'];

module.exports = {place:'Inbox and resources',states:[
  {name:'Inbox: button with the number of the questions',world:({said}) => ({talks:asks(said)}),open:({see}) => see(['button','Inbox'])},
  inbox('questions of each kind',sees('.row .primary','Do I order today?')),
  inbox('one question',undefined,said => ({talks:{retry:[said(5,true,'Plan'),said(4,false,ask('Do we keep the old ledger?'))]}})),
  inbox('very long question',undefined,said => ({talks:{retry:[said(5,true,'Plan'),said(4,false,ask(LONG))],budget:asks(said).budget}})),
  inbox('many questions',undefined,said => ({talks:{retry:[said(5,true,'Plan'),said(4,false,Array.from({length:30},(_, n) => ask('Do we do step ' + (n + 1) + '?',' background','For now: I wait.\n')).join('\n\n'))]}})),
  inbox('search',async ({type,see}) => {await type('input[placeholder="Search the Inbox…"]','ledger');await see(['.row .primary','ledger'])}),
  inbox('search finds nothing',async ({type,see}) => {await type('input[placeholder="Search the Inbox…"]','zebra');await see(['div,p','Nothing'])}),
  inbox('question is open in its chat',then(press(['.row .primary','Do we pay for ads?']),({pause}) => pause(800))),
  inbox('question is closed',async ({hover,press,see}) => {
    await hover(['.row','Do I order today?']);
    await press(['.row button','Close. The question stays in the chat']);
    await see(['div,span','Closed Do I order today?']);
  }),
  {name:'Inbox: answer is sent',world:({said}) => ({talks:asks(said),host:{fails:'The agent is gone'}}),async open(stage) {
    // The refusal comes after 300 ms, and here it never comes.
    stage.host.fromApp = () => {};
    await answer(stage);
    await stage.see(['.row .word','Sending…']);
  }},
  {name:'Inbox: answer was not sent',world:({said}) => ({talks:asks(said),host:{fails:'The agent is gone'}}),async open(stage) {
    await answer(stage);
    await stage.see(['.row .word','Failed']);
  }},
  inbox('all questions of a group are cleared',async ({find,press,see}) => {
    await press(['button','Clear all']);
    await see(['div,span','from the Inbox']);
  }),
  resources('open questions',[ask('Do we keep the old ledger?'),ask('Which color? Brown?')],sees('.ask-of-question','Open')),
  resources('answered question can go from the list',answered,sees('.ask-of-question','Yes')),
  resources('answered questions are cleared',answered,press(['.ask-of-question button','Clear the answered questions'])),
  resources('menu of the export',[ALL],press(exporting)),
  resources('menu of one kind',[ALL],press(['.ask-of-link button','Export links'])),
  resources('list was saved',[ALL],then(press(exporting,['.pop-row','Save as Markdown']),({hold}) => hold(['.toast,#toast','Saved resources.md']))),
  resources('files cannot be read',['See [the plan](gone.md).'],then(press(exporting,['.pop-row','Save the files as ZIP']),({hold}) => hold(['.toast,#toast','cannot read these files']))),
  resources('a card is folded',[ALL],press('.ask-of-file summary,.ask-of-file .card-head')),
  resources('very many and very long names',[Array.from({length:40},(_, n) => '[' + LONG + ' ' + n + '](https://www.example.org/' + 'a-long-way/'.repeat(9) + n + ')').join('\n'),Array.from({length:12},(_, n) => '[file](' + 'a-very-long-folder/'.repeat(5) + 'plan-' + n + '.md)').join('\n')]),
  // The place is far above, so the chat moves to it.
  resources('place in the chat',[ALL,Array.from({length:30},(_, n) => 'Order ' + (n + 1) + ' is paid.').join('\n\n')],async ({hover,press,pause}) => {
    await hover('.ask-of-link .ask-found');
    await press(['.ask-of-link button','Show in the chat']);
    await pause(100);
  })
]};
