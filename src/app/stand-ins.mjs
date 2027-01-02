// The app and the prototype are built from the same files. The prototype also has samples and views that only simulate
// their work. The app gets these texts in their place: a path from src/ and what the file is there, as text or as another
// file of src/. A path without a line here goes into both. When a view gets real content, delete its line.
const empty = ['steps/example.js','files/sheet-sample.js','files/samples/docx.js','files/samples/pptx.js','files/samples/pdf.js','files/samples/scripts.js',
  'review/photo-walk.js','document-review/sound-sample.js','document-review/model-sample.js','document-review/film-sample.js',
  'document-review/pricing.css','built-in/browser/pages.js','built-in/browser/sample-history.js',
  'review/bar.css','review/bar.html','terminal-samples/ansi.js','terminal-samples/programs.js','terminal-samples/shell.js'];

export const standIns = {
  ...Object.fromEntries(empty.map(file => [file,''])),
  'changes/example.js':'module.exports=[];',
  'files/example.js':'module.exports=()=>[];',
  // In the app a recording is a message, not a draft.
  'speech/dictation.js':{file:'speech/voice-message.js'},
  'speech/call.js':{file:'speech/talk.js'},
  // A recording in a comment has the real microphone.
  'speech/sample-recorder.js':{file:'speech/recorder.js'},
  // Only the Windows app keeps recordings.
  'speech/sample-recordings.js':'module.exports=undefined;',
  // A real chat brings its own machines, agents, models, steps and context.
  'models/catalog.js':{file:'app/models.js'},
  'context/sample-report.js':'function sampleReport(){return {percent:0}}',
  'limits/sample.js':'function sampleLimits(){return {meters:[]}}',
  'usage/sample-spending.js':'const sampleSpending=()=>undefined;',
  'agents/samples.js':"module.exports={more:{steps:[],reply:''},question:{},permission:{},turns:{},helpers:[]};",
  'sidebar/example.js':{file:'app/projects.js'},
  'document-review/picture-sample.js':'function samplePicture(){}',
  'document-review/pricing.js':"function reviewDocuments(){return []}\nfunction pricingAnswer(){return ''}",
  'panels/shot-list.js':'function attachShotList(){}',
  'tasks/samples.js':'module.exports=()=>null;',
  'mcp/samples.js':'module.exports=()=>null;',
  'own-agents/samples.js':'module.exports=()=>null;',
  'tasks/samples-many.js':'module.exports=()=>null;',
  'tasks/samples-spent.js':'module.exports=()=>null;',
  'memory/samples.js':'module.exports=()=>null;',
  'instructions/samples.js':'module.exports=()=>null;',
  'clowns/samples.js':'module.exports=()=>null;',
  'built-in/browser/samples.js':'module.exports=()=>{};',
  'built-in/emoji/samples.js':'module.exports=[];',
  'built-in/voice/samples.js':'module.exports=null;',
  'built-in/creative-studio/samples.js':'module.exports=null;',
  'built-in/web-search/samples.js':'module.exports=null;',
  // The agent of the chat tells its own.
  'open-session/samples.js':'module.exports=()=>null;',
  'terminal-samples/index.js':'module.exports=()=>({list:()=>[]});',
  'editor/command-samples.js':'const sampleCommands=[];',
  // The Windows app and the host of the agents have these.
  'folders/samples.js':'',
  'updates/source.js':'module.exports=host=>host.updates??(host.noUpdates??=connectUpdates(()=>{}));',
  'passwords/source.js':'module.exports=host=>host.passwords??null;',
  'agents/setup-source.js':{file:'real/installs.js'},
  'agents/provider-samples.js':'module.exports=()=>null;',
  'review/agent-setup.js':'module.exports=()=>{};',
  'settings/source.js':'module.exports=host=>host.agents;',
  // The review bar and the simulated desktop.
  'review/agent.js':'function recordedTurn(){}\nfunction reply(){}',
  'review/bar.js':'const reviewBar=null;',
  'review/samples.js':"const START_FOLDER='~',reviewSample=false;\nObject.assign(runner,{example:[],shots:[]});",
  'review/states.js':"function preview(){}\nfunction aboutText(){\n  const version=updates.state()?.version;\n  return require('edition').name+(version?' '+version:'')+'\\nChats with the agents of your machines.';\n}",
  'sandbox/desktop.js':'const isolated=false;',
  'sandbox/session.js':'startSession(parent.runner);',
};
