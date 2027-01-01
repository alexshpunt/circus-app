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
async function browserFailure({press,see}) {
  await press('.feedback [value=open]');
  await see('.feedback-browser');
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
  await see('.feedback-selection summary');
}
async function picture({page,see},broken = false) {
  const canvas = page.document.createElement('canvas'),pen = canvas.getContext('2d');
  pen.fillStyle = '#446399';
  pen.fillRect(0,0,300,150);
  pen.fillStyle = 'white';
  pen.fillText('Search',20,30);
  const input = (await see('.feedback')).querySelector('input[type=file]'),transfer = new page.DataTransfer();
  transfer.items.add(new page.File([await new Promise(done => canvas.toBlob(done))],'search.png',{type:broken ? 'text/plain' : 'image/png'}));
  input.dispatchEvent(new page.DragEvent('dragover',{bubbles:true,dataTransfer:transfer}));
  if (broken) {
    input.dispatchEvent(new page.DragEvent('dragleave',{bubbles:true}));
    input.files = transfer.files;
    input.dispatchEvent(new page.Event('change'));
  } else input.dispatchEvent(new page.DragEvent('drop',{bubbles:true,dataTransfer:transfer}));
  await see(broken ? '.feedback-picture-error' : '.feedback .thumbnail');
}
async function generated({press,see}) {
  await press('.feedback [value=open]:enabled');
  await see('.feedback-zip');
}
const failed = async ({press,see}) => {
  await press('.feedback [value=open]:enabled');
  await see('.feedback-files [role=alert]');
};

module.exports = {place:'Feedback',states:[
  files('Reviewed fields',async stage => {
    await stage.type('.feedback textarea','Search closes\nOpen Search and type abc.');
    await diagnostics(stage);
    await stage.press(['.feedback-selection summary','System']);
    await stage.press('.feedback [name=RAM]');
    await stage.press(['.feedback-selection summary','Log']);
    await stage.press('.feedback [name=component]');
    await stage.press('.feedback .refresh');
    await stage.see(['.feedback-selection .feedback-preview','10:00:01Z']);
  }),
  files('No recorded events',async stage => {
    await stage.press(['.feedback-selection summary','System']);
    await stage.press('.feedback-selection summary input');
    await stage.press('.feedback [value=open]');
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
    await stage.see(op === 'snapshot' ? '.feedback-snapshot' : '.feedback-diagnostics [role=alert]');
  },op)),
  files('ZIP ready',async stage => {
    await stage.type('.feedback textarea','Search closes');
    await picture(stage);
    await stage.press('.feedback .open-image');
    // A synthetic pointerdown outside Feedback dismisses it. Activate the preview button without one.
    (await stage.see('#imageViewer .close-preview')).click();
    await stage.press('.feedback .remove-image');
    await picture(stage);
    await generated(stage);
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
  feedback('Browser did not open','bug',browserFailure),
  feedback('Discussions did not open','idea',browserFailure),
  {name:'After a crash',width:360,world:{start:{crash:'1.2.2'}},open:({see}) => see(['.feedback','Circus closed unexpectedly'])},
  {name:'Internal error',world:{start:{feedback:{enabled:true}},services:{feedback:() => ({events:[],system:{Circus:'1.2.3'}})}},async open({page,see}) {
    page.fromApp({type:'update',version:'1.2.3',commit:'aaaaaaaaaaaa'});
    const chat = (await see('#input')).ownerDocument.defaultView;
    page.dispatchEvent(new page.ErrorEvent('error',{error:new page.Error()}));
    chat.dispatchEvent(new chat.ErrorEvent('error',{error:new chat.Error()}));
    await (await see('.feedback-selection summary')).click();
    await see(['.feedback','JS_ERROR']);
  }}
]};
