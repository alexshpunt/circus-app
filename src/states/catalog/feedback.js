const feedback = (name,kind,after,width) => ({
  name,width,world:{start:{outside:true},services:{outside:() => false}},
  async open(stage) {
    const {host,press,see} = stage;
    host.fromApp({type:'update',version:'1.2.3',commit:'aaaaaaaaaaaa'});
    if (width) await press('#sidebarToggle');
    await press('#feedback');
    if (kind) await press('.feedback [value=' + kind + ']');
    await see('.feedback-head');
    await after?.(stage);
  }
});
const copy = (denied,retry) => async ({page,press,see}) => {
  let fail = denied;
  Object.defineProperty(page.navigator,'clipboard',{value:{async writeText() {
    if (fail) throw new Error('No clipboard');
  }}});
  await press('.feedback .embed-copy');
  if (fail) await see('.feedback textarea[readonly]');
  if (retry) {
    fail = false;
    await press('.feedback .embed-copy');
  }
  if (!fail) await see(['.feedback small','Copied']);
};
async function browserFailure({press,see}) {
  await press('.feedback [value=open]');
  await see('.feedback>.feedback-error');
}

function files(name,after,fail,width) {
  const state = feedback(name,'bug',after,width);
  state.world = () => {
    const status = {enabled:true,recording:false,dumps:false};
    let second = 0;
    return {start:{feedback:status,outside:true},services:{outside:() => true,feedback({op,enabled,recording,dumps}) {
      if (op === fail) throw new Error('Unavailable');
      if (op === 'snapshot') return {events:fail === 'empty' ? [] : [{time:`2026-10-12T10:00:0${second++}Z`,component:'Chat',code:'JS_CHAT'}],
        system:{Windows:'10.0.26100',Architecture:'X64',RAM:'8192 MB',Circus:'1.2.3',WebView2:'130.0.1.2'}};
      if (op === 'save') return fail === 'large' ? {bytes:28000000,name:null} : {bytes:12100,name:'report.zip'};
      if (op === 'configure' || op === 'record') {
        Object.assign(status,{enabled:enabled ?? status.enabled,recording:recording ?? status.recording,dumps:dumps ?? status.dumps});
        if (!status.enabled) Object.assign(status,{recording:false,dumps:false});
        window.fromApp({type:'feedbackState',state:status});
      }
    }}};
  };
  return state;
}
async function diagnostics({press,see}) {
  await press('.feedback-diagnostics summary');
  await see('.feedback-selection [name=time]');
}
async function picture({page,see},broken = false) {
  const canvas = page.document.createElement('canvas'),pen = canvas.getContext('2d');
  pen.fillStyle = '#446399';
  pen.fillRect(0,0,300,150);
  pen.fillStyle = 'white';
  pen.fillText('Search',20,30);
  const input = (await see('.feedback-files')).querySelector('input'),transfer = new page.DataTransfer();
  transfer.items.add(new page.File([await new Promise(done => canvas.toBlob(done))],'search.png',{type:broken ? 'text/plain' : 'image/png'}));
  input.files = transfer.files;
  input.dispatchEvent(new page.Event('change'));
  await see(broken ? '.feedback-files [role=alert]' : '.feedback-picture');
}
async function generated({press,see}) {
  await press('.feedback [value=generate]');
  await see('.feedback-zip');
}
const failed = async ({press,see}) => {
  await press('.feedback [value=generate]');
  await see('.feedback-files [role=alert]');
};

module.exports = {place:'Feedback',states:[
  files('Reviewed fields',async stage => {
    await stage.type('.feedback [name=title]','Search closes');
    await stage.type('.feedback [name=steps]','Open Search and type abc.');
    await diagnostics(stage);
    for (const key of ['time','component','code','Windows']) await stage.press('.feedback [name='+key+']');
    await stage.press('.feedback .refresh');
    await stage.see(['.feedback-selection .feedback-preview','10:00:01Z']);
  }),
  files('No recorded events',async stage => {
    await stage.press('.feedback-diagnostics summary');
    await stage.see(['.feedback-selection p','No recorded events.']);
  },'empty'),
  files('Recording',async stage => {
    await diagnostics(stage);
    await stage.press('.feedback [name=dumps]');
    await stage.press('.feedback .record');
    await stage.see(['.feedback .record','Stop recording']);
  }),
  files('Telemetry off',async stage => {
    await diagnostics(stage);
    await stage.press('.feedback [name=off]');
    await stage.gone('.feedback .record');
    await picture(stage);
  },null,360),
  ...['configure','folder','record','snapshot'].map(op => files('Unavailable: '+op,async stage => {
    await stage.press('.feedback-diagnostics summary');
    if (op !== 'snapshot') await stage.press('.feedback '+(op === 'configure' ? '[name=off]' : '.'+op));
    await stage.see('.feedback-diagnostics [role=alert]');
  },op)),
  files('ZIP ready',async stage => {
    await stage.type('.feedback [name=title]','Search closes');
    await picture(stage);
    await generated(stage);
    await stage.press('.feedback [value=open]');
  }),
  files('Cannot read picture',stage => picture(stage,true)),
  files('ZIP too large',failed,'large'),
  files('Cannot save ZIP',failed,'save'),
  files('ZIP no longer available',async stage => {
    await generated(stage);
    await stage.press('.feedback .show');
    await stage.see('.feedback-files [role=alert]');
  },'show'),
  feedback('Choices'),
  feedback('Narrow choices',null,null,360),
  feedback('Report a bug','bug'),
  feedback('Narrow report','bug',null,360),
  feedback('Suggest an idea','idea'),
  feedback('Share other feedback','other'),
  feedback('Folded report','bug',({press}) => press('.feedback summary')),
  feedback('Report copied','bug',copy(false)),
  feedback('No clipboard access','bug',copy(true)),
  feedback('Copied after retry','bug',copy(true,true)),
  feedback('Browser did not open','bug',browserFailure),
  feedback('Discussions did not open','idea',browserFailure),
  {name:'After a crash',width:360,world:{start:{crash:'1.2.2'}},open:({see}) => see(['.feedback','WINDOW_EXIT'])},
  {name:'Internal error',world:{start:{feedback:{enabled:true}},services:{feedback:() => true}},async open({page,see}) {
    page.fromApp({type:'update',version:'1.2.3',commit:'aaaaaaaaaaaa'});
    const chat = (await see('#input')).ownerDocument.defaultView;
    page.dispatchEvent(new page.ErrorEvent('error',{error:new page.Error()}));
    chat.dispatchEvent(new chat.ErrorEvent('error',{error:new chat.Error()}));
    await see(['.feedback','JS_ERROR']);
  }}
]};
