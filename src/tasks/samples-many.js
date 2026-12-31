// Invented milestones and about 400 tasks, as many as a real project has after a few months.
const HOUR = 3600000,DAY = 24;
const dayIn = days => new Date(Date.now() + days * DAY * HOUR).toISOString().slice(0,10);
const ago = hours => new Date(Date.now() - hours * HOUR).toISOString();
const MILESTONES = [
  {name:'Checkout 2.4',date:dayIn(12),description:'A customer pays once and always sees what happened to the payment, also with a bad connection. After this release the shop has no known way to charge a card twice.\n\n**Done when**\n\n- a payment that times out ends in one charge\n- the pricing page has monthly and yearly plans\n- each receipt shows the tax of its items\n\n**Not in it:** new payment methods. They come with the launch in Spain.'},
  {name:'Launch in Spain',date:dayIn(47),description:'The shop opens in Spain with prices in euros, Bizum as a payment method and support in Spanish. The first fifty shops come from the waiting list.\n\n**Order**\n\n1. Translate the shop and the emails\n2. Add Bizum\n3. Invite the shops from the waiting list'},
  {name:'The warehouse sees each order at once, and nobody copies a list by hand any more',date:dayIn(-3),description:'Three people copy the orders into a table each morning. The warehouse gets them from the shop instead, with the place of each item on the shelves.'},
  {name:'Reports for the owners of shops',date:null,description:'An owner sees sales, returns and taxes of a month on one page and sends them to the accountant.'},
  {name:'An app for the phone',date:null,description:''},
  {name:'Checkout 2.3',state:'finished',finished:ago(24 * DAY),description:'The checkout works with the keyboard, and failed payments send an email.'},
  {name:'Move to the new servers',state:'finished',finished:ago(75 * DAY),description:'All shops run on the new servers, and the old ones are off.'}
];
/** [milestone, status, title, parts]. A part is done, works or waits by its place: the first ones are done. */
const EPICS = [
  [0,'working','Payments survive a bad connection',4,['Write down how each provider tells about a timeout','Store the result of a payment before the answer','Show the state of a payment while it runs','Send the customer back to the same order','Warn when a payment waits longer than a minute','Try the checkout with a slow phone in three browsers','Remove the old queue of payments']],
  [0,'next','Receipts that an accountant accepts',2,['Collect the tax rules of the five countries','Give each receipt a number without gaps','Put the tax rate next to each item','Send a corrected receipt after a refund','Keep the receipts for ten years']],
  [0,'done','One page for all plans',5,['Draw the page with two plans','Add the switch between monthly and yearly','Explain what happens at the end of the trial','Test the page with five customers','Send the old addresses to the new page']],
  [1,'working','The whole shop in Spanish',6,['Collect all texts of the shop in one file','Choose the names for cart, order and return','Translate the checkout','Translate the emails','Translate the help pages','Check the length of all buttons','Read all texts with a person from Spain','Show dates and prices as people there write them']],
  [1,'next','Bizum as a payment method',1,['Get the contract with the bank','Add Bizum to the checkout','Refund a payment with Bizum','Show Bizum only to customers in Spain','Test with real phones of three banks']],
  [1,'backlog','Invite the first fifty shops',0,['Write the invitation','Prepare a shop with sample products','Call the ten largest shops','Collect what stops them in the first week']],
  [2,'working','Orders reach the scanners without a list',5,['Connect the scanners to the shop','Show the place of each item on the shelves','Sort the orders by the time of the pickup','Tell the scanner when a customer cancels','Print the label at the last item','Work on when the network is away','Train the morning shift']],
  [2,'next','The stock is always right',2,['Count the stock while people work','Take an item out when it goes into a box','Put a return back on the shelf','Warn before an item runs out','Compare the count with the shop each night']],
  [3,'backlog','A month on one page',0,['Ask ten owners what they send to their accountant','Show sales and returns of a month','Show the taxes by rate','Compare a month with the year before','Save the page as a file']],
  [null,'backlog','Support answers from one place',1,['Collect mails and chats in one list','Show the last orders next to a question','Give each question one person','Suggest an answer from the help pages']],
  [5,'done','A checkout without a mouse',4,['Show the focus on all fields of the checkout','Close the card dialog with Escape','Read the errors aloud','Try it with three screen readers']],
  [6,'done','Move the shops in groups',5,['Copy the shops at night','Compare both copies','Move the ten smallest shops','Move all other shops','Turn the old servers off']]
];
const WAITS = [['Send the customer back','Warn when a payment waits'],['Collect the tax rules','Put the tax rate'],['Give each receipt a number','Send a corrected receipt'],['Put the tax rate','Send a corrected receipt'],
  ['Get the contract with the bank','Add Bizum to the checkout'],['Add Bizum to the checkout','Refund a payment with Bizum'],['Add Bizum to the checkout','Show Bizum only'],['Show Bizum only','Test with real phones'],['Refund a payment with Bizum','Test with real phones'],
  ['Check the length of all buttons','Read all texts with a person'],['Read all texts with a person','Call the ten largest shops'],['Write the invitation','Call the ten largest shops'],['Call the ten largest shops','Collect what stops them'],
  ['Test with real phones','Call the ten largest shops'],['Ask ten owners','Show sales and returns of a month'],['Show sales and returns of a month','Compare a month'],['Show sales and returns of a month','Save the page as a file']];
const WHAT = ['The search finds','The list keeps','An email tells about','Support can change','The page loads faster with','An owner can export','The phone shows','A filter for','A clear error for','Remove the old code for','Test','Undo for','A shorter text for','The help page explains','Two people can edit','Remember'];
const ABOUT = ['a changed address','orders with a gift','products without a picture','a return after thirty days','a discount code that ended','prices with four digits','a customer with two accounts','large orders of a company','an item that is sold out','saved carts','the opening hours of a shop','a delivery to a neighbor','reviews with pictures','a second currency','a vacation of the shop','an order that was split'];
const LABELS = ['payments','website','receipts','support','email','warehouse'],PRIORITY = ['medium','high','low','medium','urgent','low'];

/** task(number, title, status, priority, facts): see samples.js. Returns {milestones, tasks}. */
module.exports = function createMany(task) {
  const milestones = MILESTONES.map((facts, at) => ({id:'m' + at,version:1,state:'open',position:at + 1,finished:null,project:'Product launch',project_id:'Product launch',shared_in:'Product launch',...facts}));
  const tasks = [],HELPERS = [['Website','claude'],['Competitor research','codex'],['Product name','pi']];
  let last = 40;
  const add = (title, status, facts) => {
    const number = 'DEV-' + ++last;
    tasks.push(task(number,title,status,PRIORITY[last % 6],{labels:last % 4 ? [LABELS[last % 6]] : [],hours:status === 'done' ? last * 5 % 900 + 20 : 30,...facts}));
    return number;
  };
  for (const [milestone,status,title,done,parts] of EPICS) {
    const epic = add(title,status,{priority:status === 'working' ? 'high' : 'medium',labels:[],milestone:MILESTONES[milestone]?.name,description:'This part of the work is done when all tasks below are done. They can go to several agents at once.'});
    parts.forEach((name, at) => {
      const isNow = status === 'working' && at === done,holder = isNow && HELPERS.shift();
      add(name,at < done ? 'done' : isNow ? 'working' : status === 'backlog' ? 'backlog' : 'next',{parent_number:epic,chat:holder ? {name:holder[0],agent:holder[1],session:holder[0]} : null});
    });
  }
  WHAT.forEach((what, row) => ABOUT.forEach((about, column) => {
    const at = row * 7 + column * 5,isFinished = at % 10 < 6,where = at % 9;
    add(what + ' ' + about,isFinished ? at % 23 ? 'done' : 'canceled' : at % 10 < 8 ? 'next' : 'backlog',
      {milestone:MILESTONES[(isFinished ? [0,5,6,5,6,2] : [0,1,2,3])[where]]?.name});
  }));
  // [what must end first, what waits for it], by the first words of the titles.
  const find = words => tasks.find(({title}) => title.startsWith(words));
  for (const [first,then] of WAITS) {
    const [a,b] = [find(first),find(then)];
    if (!a || !b) throw new Error('No sample task: ' + first + ' → ' + then);
    a.blocks = [...a.blocks,b.number];
    b.blocked_by = [...b.blocked_by,a.number];
  }
  return {milestones,tasks};
};
