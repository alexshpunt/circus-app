// An invented memory for the prototype, in the form in which Circus Core tells it. A sample project and a sample chat have
// their names as IDs.
const DAY = 24 * 60 * 60 * 1000;
// {project: {catalog: what it holds}}. "global" is for all projects.
const CATALOGS = {
  Development:{Pricing:'Prices, plans and the trial, as the website shows them.',Payments:'How the backend charges, retries and checks the messages of the payment provider.',Releases:'When and how a new version goes out.'},
  'Product launch':{Budget:'What the launch can cost, and who gets how much.',Competitors:'What other products offer, with the date when we looked.'},
  Kitchen:{Materials:'What we chose for the kitchen, and why.'},
  global:{Writing:'How each text sounds, in every project.',Tools:'What works on this computer, and what does not.',Books:'Ideas from books that are worth keeping.'}
};
// [project, catalog, name, chat, kind, days ago, summary, text]. The number of a record is its place in this list.
const RECORDS = [
  ['Development','Pricing','Yearly price','Website','decision',0,'The yearly price shows the monthly rate, with the amount due up front below it',
    'The switch compares the two plans by their rate for one month. The amount that the customer pays today stands below it, in the same size as the rate.\n\n**Reason:** in the first draft people read the yearly amount as the price of one month.\n\nThe trial comes before the first payment, see [[m2]].'],
  ['Development','Pricing','Trial','Website','decision',2,'The trial asks for no card','It runs for 14 days and then stops by itself. Do not add a field for a card to the first form.\n\nTwo competitors do the same: [[m8]].'],
  ['Development','Pricing','Plan names','Website','decision',6,'The plans are Solo, Team and Studio','“Pro” is out: in the interviews nobody could say who it is for.'],
  ['Development','Payments','Retries','Backend','lesson',5,'Every retry of a payment uses the same order ID','A new ID on a retry charged a test customer two times. The result of a payment is stored under its order ID before the request is acknowledged.'],
  ['Development','Payments','Webhook secrets','Backend','fact',9,'The payment provider signs its webhooks with a different secret in the test mode, so a signature that fails on the preview server is usually not a fault in the code',
    'The preview server reads the secret from its own environment and not from the shared file.\n\nCheck in this order:\n\n1. The mode in the header of the webhook.\n2. The secret of this mode on the server.\n3. The body: a proxy that formats the JSON again breaks the signature.\n\nA webhook can come two times. This is safe because of [[m4]].'],
  ['Development','Releases','Release day','Release notes','decision',11,'New versions go out on Tuesday morning','Then the whole week is left for a fix.'],
  ['Product launch','Budget','Launch limits','Budget','decision',3,'The launch has $2,000, and hosting stays at $100 or less','Design gets $900 and ads get $1,000. A larger amount for one part needs a smaller one for another part.'],
  ['Product launch','Competitors','Trial offers','Competitor research','fact',4,'Two competitors offer a trial of 14 days without a card, and one offers 30 days with a card',''],
  ['Kitchen','Materials','Countertop','Choose a countertop','decision',12,'The countertop is quartz with a matte finish','It needs no sealing. Hot pans go on a trivet next to the stove.'],
  ['global','Tools','Printer','Tax return','fact',1,'The printer prints on both sides only from a PDF','Export a document first. Other formats print on one side, without a warning.'],
  ['global','Writing','Short sentences','Photo walk','decision',6,'Texts for customers have short sentences and no exclamation marks',''],
  ['global','Books','Everyday things','Product name','reading',20,'“The Design of Everyday Things”: an error of a user is a fault of the design','Use this idea in the review of a form: first ask what the form let the user do wrong.']
];
// A correction after the record was stored: [number, chat, days ago, the summary before]
const LATER = [[2,'Website',1,'The trial asks for a card at the start'],[8,'Website',2,'Three competitors offer a trial of 14 days without a card']];

/**
 * chatOf(name): {agent, session} of a sample chat. For the checks: write(number, changes, by) is a change of an agent, and
 * null as number makes a new record. `status` other than 200 is a fault of the next request that changes something, or of
 * each one that reads. entries: {chat: [{id, time, data}]}, what the chats show.
 */
module.exports = function createSamples(chatOf) {
  const watchers = new Set(),catalogs = [],records = new Map(),steps = [];
  const samples = {key:'samples',reads:200,writes:200,delay:0,starts:0,entries:{},recalls:{},decisions:{chosen:'typesafe',rules:{most:5,strictness:'normal',wishes:'',catalogs_off:[],kinds_off:[]},projects:{Kitchen:{chosen:'local',rules:{most:3,strictness:'normal',wishes:'',catalogs_off:[],kinds_off:['episode']}}},local:{state:'ready',received:278e6,total:278e6},models:[
    {id:'local',name:'This computer',by:'no decision model',isReady:true},
    {id:'typesafe',name:'Jev',by:'TypeSafe',isReady:true,keyPage:'https://console.typesafe.ai'},
    {id:'openrouter',name:'Jev',by:'OpenRouter',isReady:false,keyPage:'https://openrouter.ai/keys'},
    {id:'pi:typesafe/jev-latest',name:'Jev',by:'Pi, typesafe',isReady:true},
    {id:'extension:topics',name:'By topic',by:'the extension topics',isReady:true,extension:{name:'topics',about:'The newest records of the catalog that fits the message best',uses:[]}}]}};
  // As in Circus Core, a version tells only which one is newer.
  let newest = 1000;
  const tell = () => {for (const run of [...watchers]) run()};
  for (const [project,all] of Object.entries(CATALOGS)) for (const [name,description] of Object.entries(all))
    catalogs.push({id:project + '/' + name,project,name,description});

  function write(number, changes, {by = null,what,time = Date.now()} = {}) {
    const old = records.get(number),own = old?.number ?? records.size + 1,before = old && old.now,now = {is_deleted:false,text:'',kind:'fact',date:new Date(time).toISOString().slice(0,10),...before,...changes};
    const version = newest += 7;
    records.set(own,{number:own,version,now,from:old ? old.from : by,added:old?.added ?? new Date(time).toISOString()});
    steps.push({number:own,version,time:new Date(time).toISOString(),what:what ?? (!old ? 'added' : changes.is_deleted ? 'deleted' : changes.catalog && changes.catalog !== before.catalog ? 'moved' : 'corrected'),by,now,before:before ?? null});
    return {number:own,version};
  }
  RECORDS.forEach(([project,catalog,name,chat,kind,days,summary,text], index) =>
    write(null,{catalog:project + '/' + catalog,name,kind,summary,text},{by:chatOf(chat),time:Date.now() - days * DAY - index * 60000}));
  for (const [number,chat,days,summary] of LATER) {
    const {now} = records.get(number);
    steps.find(step => step.number === number).now = {...now,summary};
    records.get(number).now = {...now,summary};
    write(number,{summary:now.summary},{by:chatOf(chat),time:Date.now() - days * DAY});
  }
  samples.recalls.Website = [{records:[{number:2,name:'Trial'},{number:8,name:'Trial offers'}]}];
  samples.entries.Website = [{id:'sample-memory',time:Date.now(),data:{number:1,version:records.get(1).version}}];

  /** As Circus Core, it saves a model only if it answers. */
  function keepModel({id = 'own:' + samples.decisions.models.length,key,...own}) {
    const {models} = samples.decisions,at = models.findIndex(model => model.id === id),hasKey = !!key || !!models[at]?.own.hasKey;
    if (key?.includes('wrong')) return {status:400,body:{error:new URL(own.address).host + ' does not accept the key'}};
    models.splice(at < 0 ? models.length : at,1,{id,name:own.name,by:new URL(own.address).host,isReady:true,own:{...own,hasKey}});
    return {status:200,body:{id}};
  }
  function removeModel({id}) {
    const {decisions} = samples;
    decisions.models = decisions.models.filter(model => model.id !== id);
    if (decisions.chosen === id) decisions.chosen = 'local';
    return {status:204,body:null};
  }
  /** The user chooses who picks the records. Returns why it does not work. A key with the word "wrong" is not accepted. */
  function decide(pathname, {service,key,model,project}) {
    const {decisions} = samples,chosen = decisions.models.find(({id}) => id === (service ?? model));
    if (pathname === '/memory/key') Object.assign(chosen,{isReady:true,isWrong:key.includes('wrong')});
    else if (chosen?.isWrong) return `${chosen.by} does not accept the key`;
    else (decisions.projects[project] ?? decisions).chosen = model;
  }
  /** How the records are picked, for all projects or for one. */
  function setRules(pathname, {project,rules,isOwn}) {
    const {decisions} = samples;
    if (pathname === '/memory/rules') (decisions.projects[project] ?? decisions).rules = rules;
    else if (isOwn) decisions.projects[project] = structuredClone({chosen:decisions.chosen,rules:decisions.rules});
    else delete decisions.projects[project];
    return {status:204,body:null};
  }
  /** The records that share a long word with the message. Each next one is a little less sure. */
  function tryMessage({message,project}) {
    const {chosen,rules} = samples.decisions.projects[project] ?? samples.decisions,words = message.toLowerCase().match(/[\p{L}\d]{4,}/gu) ?? [];
    const isUnchecked = chosen === 'local',isModel = !isUnchecked && !chosen.startsWith('extension:');
    const found = [...records.values()].filter(({now:{is_deleted,catalog,kind,name,summary}}) => !is_deleted && ['global',project].includes(catalog.split('/')[0])
      && !rules.catalogs_off.includes(catalog) && !rules.kinds_off.includes(kind) && words.some(word => (name + ' ' + summary).toLowerCase().includes(word.slice(0,5))));
    return {status:200,body:{records:found.slice(0,rules.most).map(({number,now:{name,summary}}, at) => ({number,name,summary,score:isModel ? 0.96 - at * 0.07 : null})),
      isUnchecked,reason:null,wordsOnly:null,steps:{meaning:62,search:9,...isUnchecked ? {nearest:4} : isModel ? {decision:840} : {extension:3}}}};
  }
  function answer(method, {pathname,searchParams}, body) {
    if (pathname === '/memory/models') return samples.decisions;
    if (method === 'GET') {
      const sorted = steps.toSorted((a, b) => Date.parse(b.time) - Date.parse(a.time) || b.version - a.version),number = Number(searchParams.get('number'));
      if (pathname === '/memory/steps') return sorted.filter(step => !number || step.number === number);
      const shown = [...records.values()].filter(({now}) => !now.is_deleted).map(({now,...record}) => ({id:'r' + record.number,...record,...now,project:catalogs.find(({id}) => id === now.catalog).project}));
      return {records:shown,catalogs:catalogs.filter(({id}) => shown.some(record => record.catalog === id))};
    }
    const {number,version} = body,made = steps.find(step => step.number === number && step.version === version);
    if (pathname === '/memory/delete') write(number,{is_deleted:true},{what:'deleted'});
    else write(number,made.before ?? {is_deleted:true},{what:'undone'});
    setTimeout(tell);
    return {id:'m' + number};
  }
  return Object.assign(samples,{
    async ask({method,path,body}) {
      if (path === '/memory/wake') {
        samples.starts++;
        return {status:204,body:null};
      }
      if (samples.delay) await new Promise(resolve => setTimeout(resolve,samples.delay));
      const kind = method === 'GET' ? 'reads' : 'writes',status = samples[kind];
      if (kind === 'writes') samples.writes = 200;
      if (status !== 200) return {status,body:{error:'Circus Core did not answer.'}};
      if (path === '/memory/model/save') return keepModel(body);
      if (path === '/memory/model/remove') return removeModel(body);
      if (path === '/memory/rules' || path === '/memory/own') return setRules(path,body);
      if (path === '/memory/trial') return tryMessage(body);
      if (path === '/memory/key' || path === '/memory/model') {
        const error = decide(path,body);
        return error ? {status:400,body:{error}} : {status:204,body:null};
      }
      if (method === 'POST' && records.get(body.number).version !== body.version) return {status:409,body:{error:'The record changed.'}};
      return {status:200,body:structuredClone(answer(method,new URL(path,'http://samples'),body))};
    },
    watch(run) {
      watchers.add(run);
      return () => watchers.delete(run);
    },
    tell,
    /** What the agent of a chat does, with the entry that its chat gets. */
    write(number, changes, chat) {
      const data = write(number,changes,{by:chatOf(chat)});
      (samples.entries[chat] ??= []).push({id:'memory-' + data.number + '-' + data.version,time:Date.now(),data});
      tell();
      return data;
    }
  });
};
