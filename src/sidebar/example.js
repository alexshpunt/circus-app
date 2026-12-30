const samples = require('agents/samples');
// These chats came with the states of the agents, so an older saved tree gets them too.
function sampleAgents(root) {
  const {releaseNotes,trialPeriods,hosting,invoices} = samples.turns;
  const find = name => descendants(root).find(item => item.name === name);
  function add(parent,id,harness,name,turn) {
    if (!parent || get(id,root)) return;
    attach(parent,topic(name,parent.path,{id,harness,history:[turn]}));
  }
  const expanded = descendants(root).filter(item => item.expanded === false);
  add(find('Development'),'release-notes','codex','Release notes',releaseNotes);
  add(find('Product launch'),'invoices','claude','Invoices',invoices);
  // Three chats that the agent of Backend started for its own work.
  const backend = find('Backend'),isNew = !backend?.children.length;
  for (const {id,harness,name,turn} of samples.helpers) add(backend,id,harness,name,turn);
  if (backend && isNew) backend.expanded = false;
  find('Competitor research')?.history?.push(trialPeriods);
  find('Budget')?.history?.push(hosting);
  const lighting = find('Lighting'),tax = find('Tax return');
  if (lighting) lighting.unread = true;
  if (tax) tax.awake = false;
  for (const item of expanded) item.expanded = false;
  for (const item of descendants(root)) item.agent = agentOf(item.history?.at(-1));
}
function example(initial) {
  function sample(harness, name, user, text, path = '') {
    const item = topic(name,path);
    item.harness = harness;
    item.history = [{t:'09:15:00',user,tools:[],responses:[{rt:'09:15:03',text}]}];
    return item;
  }
  const main = topic(initial.title || 'New chat');
  main.main = true;
  if (initial.agentSetup) return {root:node('root','top level',[main]),selected:main,answered:{},agents:true};
  const website=topic('Website','/work/website');
  website.harness='codex';
  website.history=[{
    summaries:{user:'Built the pricing page from the brief'},
    pricing:true,t:'09:15:00',user:'Can you put together a pricing page for Fieldwork? I want to try the billing switch and review the copy before we ship.',
    tools:[
      {t:'09:15:01',name:'read',args:'Brief.md',durationMs:38,result:'Two plans, monthly and yearly billing. No card for the trial.'},
      {t:'09:15:02',name:'write',args:'Pricing.html',durationMs:76,result:'Saved the interactive pricing preview.'}
    ],
    responses:[{rt:'09:15:05',text:'I built a working preview. Switch to **Yearly** to compare the monthly rate with the amount due up front. The trial buttons show the next step without creating an account.\n\n[Pricing.html](#pricing-html)\u2003[Brief.md](#pricing-md)\u2003[Mobile.png](#pricing-png)\u2003[Switch.mp4](#pricing-mp4)\u2003[Saving.gif](#pricing-gif)\u2003[Welcome.wav](#pricing-wav)\u2003[Camera.glb](#pricing-glb)\n\nOne open question: should we show the annual total on each plan, or only at checkout?'}]
  }];
  const backend = sample('claude','Backend','How can we avoid charging twice on a retry?',
    'Use the same order ID on every retry. Store the payment result against that ID before you acknowledge the request.','/work/api');
  backend.history.push(require('steps/example'));
  const development = group('Development',website,backend);
  development.path = '/work/website';
  const marketing = group('Marketing',
    sample('antigravity','Competitor research','Compare the trial periods.',
      'Two competitors offer 14 days without a card. The third offers 30 days but asks for billing details up front.'),
    sample('pi','Product name','Give me three names for a travel journal.',
      '1. **Waymark** — a record of places.\n2. **Daylight** — a daily photo diary.\n3. **Field Notes** — a pocket journal.'));
  const launch = group('Product launch',development,marketing,
    sample('claude','Budget','Split $2,000 between design, hosting and ads.',
      '| Item | Budget |\n| --- | ---: |\n| Design | $900 |\n| Hosting | $100 |\n| Ads | $1,000 |'));
  launch.appearance = {icon:'Planet',color:'Violet'};
  development.appearance = {icon:'Code block'};
  marketing.appearance = {icon:'Megaphone'};
  const kitchen = group('Kitchen',
    sample('pi','Choose a countertop','Which surface needs less maintenance?',
      'Quartz does not need sealing. For a busy kitchen I’d choose a matte finish and keep a trivet next to the stove.'),
    sample('antigravity','Lighting','Where should the task lights go?',
      'Mount the strip near the front edge of the upper cabinets. That keeps the light in front of your hands.'));
  kitchen.appearance = {icon:'Food'};
  const renovation = group('Renovation',kitchen,
    sample('codex','Bathroom tiles','How much tile do we need for 8 square meters?',
      'Allow 10% for cuts and breakage: **8.8 m²**. Round up to full boxes from one batch.'));
  renovation.appearance = {icon:'Home',color:'Teal'};
  renovation.expanded = false;
  const walk = require('review/photo-walk');
  const photo = sample('pi',walk.title,walk.user,walk.withShotList);
  photo.photo = true;
  photo.history[0].tools=[
    {t:'09:15:01',name:'read',args:'Route notes.md',durationMs:37,
      result:'Bakery → footbridge → market → bakery. Walk clockwise to keep the morning sun behind you.'},
    {t:'09:15:02',name:'write',args:'Shot list.md',durationMs:64,
      result:'Saved five shots and a rainy day alternative.'}
  ];
  const root = node('root','top level',[main,launch,renovation,photo,
    sample('codex','Tax return','What should I gather before my appointment?',
      'Bring your income statements, expense receipts and last year’s return. Keep the original receipts and send copies.')]);
  sampleAgents(root);
  return {root,selected:main,answered:{},agents:true};
}
