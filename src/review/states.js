// The states that the review bar opens in a chat of the prototype.
function aboutText(){return 'Circus · HTML prototype\nAll sessions, exports and the clipboard are local simulations.'}
function setDraft(value){$('input').value=value;draftEditor.changed();draftEditor.reconcile()}
/** Puts comments on the first answer: [[quote, reaction, comment]]. The annotator starts after this and shows them. */
function seedNotes(notes){
  const chat=$('chat'),{turn}=chat.firstElementChild,text=chat.querySelector('.reply .response').textContent;
  for(const [quote,reaction,comment=''] of notes){
    const from=text.indexOf(quote);
    if(from<0)throw new Error('Review quote missing: '+quote);
    savedMarks.marks.push({turn,index:0,from,to:from+quote.length,quote,reaction,comment});
  }
  chat.follow=false;
  chat.scrollTop=0;
  updateJump();
}
function preview(options){
  const {scene,prompt,history,steer,queue,draft,overlay,hideActivity}=options;
  const text=prompt.trim()||'Review the chat and explain how the bridge works.';
  if(hideActivity!==$('main').classList.contains('noact')){
    if(panels&&!hideActivity)panels.openHistory();
    else toggleAct();
  }
  const compactScene=scene.startsWith('compact');
  if(history||compactScene||['history','exit','restart'].includes(scene)){
    cfg.title='Circus discussion';loadConversation(scene==='history'?prompt:'');
  }
  if(scene==='annotations'){
    const walk=require('review/photo-walk');
    cfg.title=walk.title;
    turns=[{t:'07:10:12',user:prompt.trim()||walk.user,tools:[],responses:[{rt:'07:10:16',text:walk.text}]}];
    home=false;context();render();
    seedNotes(walk.notes);
  }else if(scene==='playback'){
    cfg.title='Circus discussion';
    recordedTurn(0,prompt.trim()?{user:prompt.trim()}:null);
  }else if(scene==='work')previewWork(prompt);
  else if(scene==='draft')setDraft(text);
  else if(scene==='markdown'){
    setDraft(draft||'# Review the composer\n\nMarkdown starts on the **second line**.\n\n## Things to try\n\n- Paste a screenshot between paragraphs.\n- Expand and collapse the editor. The image stays in place.\n- Press `Ctrl+Z` to undo the paste.\n\nPaste an image here: ');

  }
  else if(['connect','starting','sending','fail'].includes(scene)){
    setDraft(text);fail=scene==='fail';begin();if(scene!=='connect')clock.step();if(scene==='sending'||scene==='fail')clock.step();
  }else if(compactScene){
    const type=scene.split('-')[1];
    const reason=type==='overflow'?'overflow':['auto','skip'].includes(type)?'threshold':'manual';
    compact(reason,type);
    if(queue||type==='overflow'){setDraft('Also check the Windows path.');submit(true)}
  }else if(['exit','restart'].includes(scene)){
    simulate('exit');
    if(scene==='restart')restart();
  }else if(!['home','history','voice','dictate','dictate-fail'].includes(scene)){
    if(home){home=false;cfg.title=unnamedSession();context()}
    ask=scene==='ask';send(text);
    const ticks={read:1,bash:4,stream:11,stop:11,done:0}[scene]||0;
    if(ticks)clock.step(ticks*260);
    if(scene==='done')while(st.running&&clock.pending())clock.step();
    if(scene==='stop')stop();
    if(st.running&&steer){setDraft('Focus on the composer.');submit(false)}
    if(st.running&&queue){setDraft('Then summarize the changes.');submit(true)}
  }
  if(draft&&!connecting&&scene!=='fail'&&scene!=='draft'&&scene!=='markdown')setDraft(draft);
  if(scene==='voice'){startCall();clock.step(6000)}
  if(scene.startsWith('dictate')){
    startDictation();clock.step(6000);
    if(scene==='dictate-fail'){failDictation=true;transcribe(false);clock.step(1100)}
  }
  if(overlay==='palette')palette();
  if(overlay==='model')pickModel();
  if(overlay==='reasoning')pickLevel();
  if(overlay==='recent')showRecents();
  if(overlay==='file')mainMenuButton().click();
  clock.control(host.paused,host.rate);
}
if(cfg.seedPhoto){
  delete cfg.seedPhoto;
  seedNotes(require('review/photo-walk').notes);
}

// Visual replay of the captured pane. No commands run and no live agent is connected.
function previewWork(prompt){
  const turn={t:'07:39:21',started:clock.now()-41000,user:prompt.trim()||host.work.user,responses:[{rt:'07:39:21',text:host.work.response}],
    tools:structuredClone(host.work.tools)};
  home=false;st.running=true;cfg.title='Circus discussion';turns.push(turn);context();render();
  later(1000,()=>{
    Object.assign(turn.tools.at(-1),{live:false,durationMs:438,result:'1200×754 · detail_image_pixels'});
    const response={rt:'07:40:09',text:''};turn.responses.push(response);
    streamText(turn,response,host.work.answer,()=>finish(turn));
  });
}
