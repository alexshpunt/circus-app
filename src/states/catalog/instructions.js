// The instructions for all projects and for one project in the settings, and the row in the answer of the agent that changed them.
const {page,sees,KEPT,FULL} = require('catalog/settings').parts,{never} = require('catalog/speech').parts;
const {SHOP,createDisk,chat,newChat,minutesAgo,files} = require('world');

const by = {agent:'pi',session:'retry'},other = {agent:'claude',session:'gone'};
const ALL = [['Run the tests before you finish.\n',null,9000],['Run the tests before you finish.\nWrite in English.\n',null,3000]];
const SHOPS = [['The prices are in prices.csv.\n',null,9000],['The prices are in prices.csv.\nAsk before you change one.\n',other,3000],
  ['The prices are in prices.csv.\nAsk before you change one.\nnpm start opens port 4000.\n',by,5]];
const answer = (body, status = 200) => ({status,body});
/** texts: {place: [[text, by, minutes ago, what]]}, the oldest first. The versions are 1, 2, 3. fails: why no change is stored. */
function keeps(texts, {fails} = {}) {
  const histories = Object.fromEntries(Object.entries(texts).map(([place,all]) => [place,all.map(([text,by,minutes,what = 'changed'],at) =>
    ({version:at + 1,time:minutesAgo(minutes),what,by,text,before:all[at - 1]?.[0] ?? ''})).reverse()]));
  const write = (place, text, by = null, what = 'changed') => {
    const steps = histories[place] ??= [];
    steps.unshift({version:steps.length + 1,time:minutesAgo(0),what,by,text,before:steps[0]?.text ?? ''});
    return answer({});
  };
  return {write,answerList({path,body}) {
    if (!path.startsWith('/instructions')) return;
    if (path === '/instructions') return answer({instructions:Object.entries(histories).map(([place,[{version,text}]]) => ({place,version,text}))});
    const place = body.place.row ?? body.place,steps = histories[place] ?? [];
    if (path === '/instructions/steps') return answer({steps});
    if (fails) return answer({error:fails},500);
    if (body.version !== (steps[0]?.version ?? 0)) return answer({error:'The instructions changed'},409);
    return path === '/instructions/undo' ? write(place,steps[0].before,null,'undone') : write(place,body.text);
  }};
}
const field = '.instructions-field textarea:not([readonly])',save = '.instructions-field .mainbtn';
const all = (name, open, host) => page('Instructions',name,open,host);
/** The row of the shop in Settings → Projects, with its field open. */
const shop = (name, open, host, disk) => page('Projects',name,async stage => {
  await stage.press(['.settings-page li:first-child button','nstructions']);
  await stage.see(field);
  await open?.(stage);
},host,() => ({list:[newChat(),chat('retry','Payment retries'),...KEPT],...disk && {disks:{'':createDisk(SHOP,{...files,...disk})}}}));
const openFirst = async ({press,see}, at = 1) => {
  await press('.instructions-steps>summary');
  await press(`.instructions-steps li:nth-child(${at}) summary`);
  await see('.instructions-steps .code-row');
};
const copy = ({press}) => press(['.instructions-field button','Copy from AGENTS.md']);
const note = (name, steps, last, {at = {place:'project-Shop',version:3},...more} = {}) => ({name:'Row in the answer: ' + name,world:{host:{...keeps({'project-Shop':steps,global:ALL},more),
  keptEntries:{retry:[{id:'n1',timestamp:minutesAgo(1),customType:'instructions',data:at}]}}},async open(stage) {
  await stage.see('#chat .change-row summary');
  // The chat draws its answers again after the start.
  await stage.pause(1000);
  await stage.press('#chat .change-row summary');
  await stage.see('#chat .change-row [open] .call-content');
  await last?.(stage);
}});

module.exports = {place:'Instructions',states:[
  all('nobody wrote one'),
  all('saved rules with two changes',undefined,keeps({global:ALL})),
  all('changes are open',openFirst,keeps({global:ALL})),
  all('change was not saved',async ({type,press,see}) => {
    await see(field);
    await type(field,'Check the result.');
    await press(save);
    await see(['.settings-error','The instructions were not saved: ' + FULL]);
  },keeps({},{fails:FULL})),
  all('Circus Core is too old',sees(['.settings-page','newer Circus Core']),{answerList:({path}) => path.startsWith('/instructions') && answer({error:'Not found'},404)}),
  all('Circus Core did not answer',sees(['.settings-page','Circus Core did not answer: ' + FULL]),{answerList:({path}) => path.startsWith('/instructions') && answer({error:FULL},500)}),
  all('Circus Core does not answer yet',undefined,{answerList:({path}) => path.startsWith('/instructions') && never()}),
  shop('instructions of a project',undefined,keeps({'project-Shop':SHOPS})),
  shop('instructions of a project without one'),
  shop('who changed the instructions',stage => openFirst(stage,2),keeps({'project-Shop':SHOPS})),
  shop('former text did not come back',async stage => {
    await openFirst(stage,2);
    await stage.press(['.instructions-steps button','Bring back this text']);
    await stage.see(['.settings-error','The former text did not come back: ' + FULL]);
  },keeps({'project-Shop':SHOPS},{fails:FULL})),
  shop('instructions changed during an edit',async stage => {
    const {host,type,press,see} = stage;
    await openFirst(stage);
    await type(field,'Mine.');
    host.write('project-Shop','A new text of an agent.\n',by);
    await press(save);
    await see(['.settings-error','they changed meanwhile']);
    await see(['.instructions-field [role=status]','changed while you edited them']);
  },keeps({'project-Shop':SHOPS})),
  shop('edit was cancelled',async ({type,press,until,find}) => {
    await type(field,'Mine.');
    await press('.instructions-field [data-cancel]');
    await until(() => find(field).some(({value}) => value.startsWith('The prices')),'the saved text');
  },keeps({'project-Shop':SHOPS})),
  shop('agent took back a change',openFirst,keeps({'project-Shop':[...SHOPS,[SHOPS[1][0],by,1,'undone']]})),
  shop('text of AGENTS.md is in the field',async stage => {
    await copy(stage);
    await stage.see(['.instructions-field [role=status]','AGENTS.md stays in the folder']);
  },keeps({'project-Shop':SHOPS}),{'AGENTS.md':'# Shop\n\nRun `npm test` before each commit.\n'}),
  shop('folder has no AGENTS.md',async stage => {
    await copy(stage);
    await stage.see(['.settings-error','There is no AGENTS.md']);
  }),
  note('changed',SHOPS),
  note('changed for all projects',SHOPS,undefined,{at:{place:'global',version:2}}),
  note('taken back',SHOPS,async ({press,see}) => {
    await press(['#chat .change-row button','Undo']);
    await see(['#chat .change-row button','Do it again']);
  }),
  note('changed again later',[...SHOPS,['npm start opens port 5000.\n',other,1]]),
  note('Undo fails',SHOPS,async ({press,see}) => {
    await press(['#chat .change-row button','Undo']);
    await see(['#chat .change-row',FULL]);
  },{fails:FULL})
]};
