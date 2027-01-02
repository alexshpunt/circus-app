const INSTALLED = {version:'0.2.10',commit:'aaaaaaaaaaaa',checkedAt:new Date().toISOString(),work:null,ready:null,error:null};
const NEXT = {version:'0.2.11',commit:'bbbbbbbbbbbb'},NEW_PAGE = {...NEXT,isPage:true};
const tell = ({host}, state) => host.fromApp({type:'update',...INSTALLED,...state});
const update = (name, state, last, more) => ({name,...more,async open(stage) {
  tell(stage,state);
  await last?.(stage);
}});
/** The page Updates of the settings. */
const settings = (name, state, last) => update('Settings: ' + name,state,async stage => {
  await stage.press(['button','Settings']);
  await stage.press('[data-section=updates]');
  await stage.see(['#settings','Last check']);
  await last?.(stage);
});
/** The user pressed the button, and Windows answers with what a restart loses. */
const asks = (name, ready, losses) => update(name,{ready},async ({press,host,see}) => {
  await press('#updateButton');
  host.fromApp({type:'update_losses',losses});
  await see('dialog[open]');
});
const LOSSES = [
  'The draft in “Bathroom tiles” is lost, including tile.png.',
  'The message being sent in “Payment retries” loses its attachments.',
  'The draft in “Budget” is lost, including invoice.pdf.'
];
const deferred = (name,error) => update(name,{ready:NEXT},async stage => {
  await stage.press('#updateButton');
  tell(stage,{ready:NEXT,deferred:true,error});
  await stage.hold(['#toast',error]);
});
/** Circus Core did not update. */
const coreFails = (name, problem, last) => ({name,async open(stage) {
  stage.host.fromApp({type:'agents',message:{op:'core_update',problem}});
  await stage.see(['button','Try again']);
  await last?.(stage);
}});

module.exports = {place:'Updates',states:[
  update('New version is ready',{ready:NEXT},({see}) => see(['button','Update'])),
  update('New interface is ready',{ready:NEW_PAGE},({see}) => see(['button','Update'])),
  update('Tooltip of the update',{ready:NEXT},async ({hover,see}) => {
    await hover('#updateButton');
    await see(['div','Restart Circus with version']);
  }),
  update('Circus restarts',{ready:NEXT},async ({press,see}) => {
    await press('#updateButton');
    await see(['button','Restarting…']);
  }),
  update('Circus loads the new interface',{ready:NEW_PAGE},async ({press,see}) => {
    await press('#updateButton');
    await see(['button','Updating…']);
  }),
  deferred('A window did not answer','Circus could not check all windows. Try Update again.'),
  deferred('Another copy is open','Close the other copy of Circus and try Update again.'),
  asks('Restart loses a draft',NEXT,LOSSES.slice(0,1)),
  asks('Restart loses several drafts',NEXT,[...LOSSES,...LOSSES.map(loss => loss.replace(/“[^”]*”/,'“Another chat”'))]),
  asks('New interface loses a message',NEW_PAGE,LOSSES.slice(2)),
  update('New version next to a small side panel',{ready:NEXT},async ({host,press,see}) => {
    host.tell('retry',{sessionUpdate:'usage_update',used:48_000,size:200_000});
    await press('#contextChip');
    await see(['#panelHeader','Usage']);
  }),
  update('New version in a narrow window',{ready:NEXT},({see}) => see('#updateButton'),{width:420}),
  settings('Circus is up to date',{}),
  settings('Circus never looked for a version',{checkedAt:null}),
  settings('Circus looks for a version',{work:'checking'}),
  settings('New version is built',{work:'building'}),
  settings('New version is downloaded',{work:'downloading'}),
  settings('New version is ready',{ready:NEXT}),
  settings('New interface is ready',{ready:NEW_PAGE}),
  settings('Build failed',{error:'The new build failed: error CS0103: The name “Feed” does not exist in the current context'}),
  settings('New version did not start',{error:'Version 0.2.11 did not start, so version 0.2.10 came back.'}),
  settings('Failed with a long reason',{error:'The new build failed: ' + 'src/pay.js(12,4): error: the part is missing. '.repeat(12)}),
  settings('Circus restarts',{ready:NEXT},async ({press,see}) => {
    await press('[data-do=install]');
    await see(['#settings','Circus restarts']);
  }),
  coreFails('Circus Core was not updated','the download did not finish'),
  coreFails('Circus Core was not updated, with a long reason','npm error code ENOSPC, there is no space left on the device, and the older version stays in /home/ada/.local/share/circus-core/versions/2026-12-30'),
  coreFails('Circus Core was not updated while the agent works','the download did not finish',({work}) => work('retry'))
]};
