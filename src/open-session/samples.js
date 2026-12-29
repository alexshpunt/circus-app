// The sessions of the samples. No agent runs, so the time that each of them takes is only simulated.
const HOUR = 3600e3,LIST_MS = 900,OPEN_MS = 1500;
const SESSIONS = {
  pi:[['Fix the rounding of the total in the cart',4*60e3,{terminal:'t7'}],['Backend',.6*HOUR],['Add a discount code to the checkout',3*HOUR],
    ['Why does the import of the supplier price list stop after 5,000 rows, and can it go on from the last good row?',9*HOUR],
    ['Untitled session',50*HOUR],['Update the tax rates for 2027',98*HOUR],['First look at the project',420*HOUR]],
  claude:[['Review the checkout before the release',1.5*HOUR],['Write tests for the discount codes',28*HOUR]],
  codex:[['Speed up the product list',5*HOUR],['Find the slow query',52*HOUR]]
};
const TURNS = [
  {t:'16:02:10',user:'Add a discount code to the checkout. One code for each order.',tools:[],responses:[{rt:'16:03:41',text:'The checkout has a field for a code now. The server checks the code and changes the total. A second code replaces the first one.'}]},
  {t:'16:08:22',user:'What happens with an expired code?',tools:[],responses:[{rt:'16:08:40',text:'The field keeps the code and says **This code has expired**. The total does not change, and the customer can still pay.'}]}
];
const pause = (clock, ms) => new Promise(done => clock.after(done,ms));

/** projects(): the sidebar, if there is one. */
module.exports = ({clock,projects}) => ({
  async list({agent}) {
    await pause(clock,LIST_MS);
    return (SESSIONS[agent] ?? []).map(([title,age,more],n) => ({id:agent+n,title,updatedAt:new Date(Date.now()-age).toISOString(),...more}));
  },
  chatOf:({title}) => projects()?.find(({name}) => name === title),
  show:chat => projects().select(chat),
  open:() => ({opened:pause(clock,OPEN_MS),leave() {}}),
  turns:() => structuredClone(TURNS)
});
