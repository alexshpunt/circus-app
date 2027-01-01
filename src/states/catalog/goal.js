// The goal of a chat, see built-in/goal: the card of a proposal, its outcomes and the line above the message field.
const at = new Date().toISOString();
const entry = data => ({customType:'goal',id:data.event + (data.id ?? data.proposal ?? ''),timestamp:at,data});
const proposed = (id, title, objective, kind = 'finite') => entry({event:'proposed',id,title,objective,kind});
const EXPORT = proposed('g1','Export of the orders','A person exports the orders of a month as one CSV file, and the sums equal the ones of the shop.');
const confirmed = entry({event:'confirmed',proposal:'g1'});
const SHOP = proposed('g2','A shop that is easy to use','Keep building and trying the shop together. It moves towards this when a new person buys without help.\nEach change is tried in a narrow and in a wide window.','standing');
const goal = (name, entries, sign, last, host) => ({name,world:{host:{keptEntries:{retry:entries},...host}},async open(stage) {
  await stage.see(sign);
  await last?.(stage);
}});

module.exports = {place:'Goal',states:[
  goal('A goal is proposed',[EXPORT],['#chat .goal-card','Export of the orders']),
  goal('A proposal that replaces the goal',[EXPORT,confirmed,SHOP],['#chat .goal-card','Replaces the current goal']),
  goal('A comment on a proposal',[SHOP],['#chat .goal-card','Confirm'],async ({type,see}) => {
    await type('#chat .goal-card textarea','Name the payment too.');
    await see(['#chat .goal-card button','Send comment']);
  }),
  goal('The goal is active',[EXPORT,confirmed],['.goal-line','Export of the orders']),
  goal('The goal is blocked',[EXPORT,confirmed,entry({event:'blocked',title:'Export of the orders',reason:'The shop gives no sums for refunds without a new key.'})],['#chat .goal-note','Goal blocked']),
  goal('The goal is finished',[EXPORT,confirmed,entry({event:'finished',title:'Export of the orders'})],['#chat .goal-note','Goal finished']),
  goal('A comment goes to the agent',[EXPORT],['#chat .goal-card','Confirm'],async ({type,key,see}) => {
    await type('#chat .goal-card textarea','Name the payment too.');
    await key('Control+Enter','#chat .goal-card textarea');
    await see(['#chat .goal-card','Your comment']);
  }),
  goal('A rejected proposal keeps the goal',[EXPORT,confirmed,SHOP],['#chat .goal-card','Reject'],async ({press,see}) => {
    await press(['#chat .goal-card button','Reject']);
    await see(['#chat .goal-note','Proposed goal rejected']);
  }),
  goal('The goal is cleared',[EXPORT,confirmed],['.goal-line','Export of the orders'],async ({press,see}) => {
    await press('[aria-label="Clear the goal"]');
    await see(['#chat .goal-note','Goal cleared']);
  }),
  goal('Clearing the goal did not arrive',[EXPORT,confirmed],['.goal-line','Export of the orders'],async ({press,see}) => {
    await press('[aria-label="Clear the goal"]');
    await see(['body','The goal was not cleared']);
  },{entryFails:'The connection to the agent host is gone.'}),
  goal('A decision did not arrive',[EXPORT],['#chat .goal-card','Confirm'],async ({press,see}) => {
    await press(['#chat .goal-card button','Confirm']);
    await see(['body','The goal was not changed']);
  },{entryFails:'The connection to the agent host is gone.'}),
]};
