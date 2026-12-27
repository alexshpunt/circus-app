// Simulated work: the turns of the sample chats that are in the middle of something, and what an agent
// does next. A step is [tool, target, result]. No command runs.
const more = {
  steps:[
    ['read','src/plan.md','The next step is to check the copy and the totals.'],
    ['grep','TODO','2 matches in 2 files'],
    ['edit','src/plan.md','Updated the plan.'],
    ['bash','npm test','42 passed']
  ],
  reply:'Done. I made the change and checked the result.'
};
const question = {text:'Which of the two should I keep?',answers:['The new one','The old one','Both']};
const permission = {text:'Run this command?',command:'git push origin main'};
const call = (t,name,args,durationMs,result) => ({t,name,args,...(name === 'bash' && {cmd:args,exit:0}),durationMs,result});

const releaseNotes = {
  t:'09:41:10',user:'Write the release notes for 2.4 from the merged changes.',working:true,spent:74,step:'Reading CHANGELOG.md',responses:[],
  tools:[call('09:41:12','bash','git log v2.3..HEAD --oneline',210,'31 commits'),
    call('09:41:15','read','docs/release-style.md',40,'Start with what the reader can do now.')],
  next:{
    steps:[['read','CHANGELOG.md','The last entry is 2.3.'],['grep','breaking','No matches'],
      ['edit','CHANGELOG.md','Added the section for 2.4.'],['bash','npm run docs:check','All links work.']],
    reply:'The notes for **2.4** are in CHANGELOG.md. They start with offline mode, then list 12 fixes. There are no breaking changes.'
  }
};
const trialPeriods = {
  t:'09:28:00',user:'Check the same facts on their pricing pages with the test suite.',working:true,spent:744,responses:[],
  quiet:{kind:'command',what:'npm test',ran:724,silent:484},
  tools:[call('09:28:03','read','research/trials.md',35,'Three competitors.'),call('09:28:09','edit','tests/trials.spec.js',52,'Added three checks.')]
};
const hosting = {
  t:'09:36:20',user:'Fit the hosting plan into the budget.',spent:9,responses:[],
  tools:[call('09:36:22','read','budget.csv',31,'Hosting: $100'),call('09:36:27','read','hosting-plans.md',44,'Starter $9 a month, Team $29 a month')],
  waits:{text:'Which hosting plan should I count in?',answers:['Starter, $108 a year','Team, $348 a year','Leave hosting out']},
  next:{steps:[['edit','budget.csv','Updated 1 row.']],reply:'I updated the budget. The rest of the money goes to ads, so the total stays at **$2,000**.'}
};
const invoices = {
  t:'09:20:00',user:'Match the invoices of November with the bank statement.',spent:31,responses:[],fault:'link',
  tools:[call('09:20:02','read','bank-november.csv',48,'64 rows'),call('09:20:09','grep','INV-11','18 matches in 1 file')],
  next:{steps:[['read','invoices/november.csv','19 invoices']],
    reply:'18 of 19 invoices match. **INV-1107** has no payment on the statement.'}
};
// The agent of one chat gave these parts of its work to agents of their own.
const helpers = [
  {id:'retry-tests',harness:'codex',name:'Retry tests',turn:{
    t:'09:40:30',user:'Write tests for a payment that is sent twice with the same order ID.',working:true,spent:41,step:'Editing retry.test.js',responses:[],
    tools:[call('09:40:32','read','src/payments.js',38,'charge() takes an order and a card.'),call('09:40:39','edit','tests/retry.test.js',55,'Added two tests.')],
    next:{steps:[['bash','npm test -- retry','2 passed']],reply:'Both tests pass: a second charge with the same order ID returns the first result.'}
  }},
  {id:'payment-logs',harness:'claude',name:'Payment logs',turn:{
    t:'09:38:10',user:'Look for orders that were charged twice in the logs of this month.',spent:26,
    tools:[call('09:38:12','grep','charge.created','1,204 matches in 30 files')],
    responses:[{rt:'09:38:36',text:'Three orders were charged twice: **4127**, **4310** and **4388**. Each had a retry after a timeout.'}]
  }},
  {id:'provider-docs',harness:'pi',name:'Provider docs',turn:{
    t:'09:35:00',user:'How long does the payment provider keep an idempotency key?',spent:12,
    tools:[call('09:35:03','read','docs/provider/retries.md',44,'Keys expire after 24 hours.')],
    responses:[{rt:'09:35:12',text:'It keeps a key for 24 hours. A retry after that charges again, so the server needs its own record.'}]
  }}
];
module.exports = {more,question,permission,call,helpers,turns:{releaseNotes,trialPeriods,hosting,invoices}};
