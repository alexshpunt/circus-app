const reactionIcon=require('./reaction-icon');
// writes: the field is open. Next to a recording the window can be without it.
// voice: the state of the microphone, "on" or "off". Without it there is no button. In a conversation it is "point": the finger
// stands in the place of the microphone.
const POINT='👆';
// actions: what other extensions do with the selected words, see selection-actions.js.
module.exports=function selectionTools(composerIcon,current,editing,picker,quotes=true,voice,writes=editing,actions=[]){
  const reactions=['❤️','🎉','🔥','👏','🤔','😂','😮','😕','🙏','✅','👀','💡','🚀','💯','✨','🙌','🤝','😅','🥰','😢','⚠️','🐛','💪','⭐'];
  function action(id,label,icon=reactionIcon(id)){
    const chosen=current.reaction===id?' chosen':'';
    const state=chosen||id==='comment'&&writes||id==='voice'&&voice==='on'?' aria-pressed="true"':id==='more'?' aria-haspopup="true" aria-expanded="'+!!picker+'"':'';
    return '<button class="tool'+chosen+'" data-act="'+id+'"'+state+' aria-label="'+label+'" title="'+label+'">'+icon+'</button>';
  }
  function toolbar(){
    const extra=current.reaction&&!['👍','👎','❓','🚫',...(voice==='point'?[POINT]:[])].includes(current.reaction);
    return '<div class="tools" role="toolbar" aria-label="Selection actions">'+
      (editing||!quotes?'':action('quote','Quote',composerIcon('quote')))+
      action('comment','Comment',composerIcon('comment'))+
      (voice==='point'?action(POINT,'Point at this'):voice?action('voice',voice==='on'?'Stop and keep the recording':'Record a voice comment',composerIcon('mic')):'')+
      actions.map(({name,icon},at)=>action('tool-'+at,name,icon)).join('')+'<span class="group button-plate">'+
      action('👍','Like')+action('👎','Dislike')+
      action('❓','Explain this')+action('🚫','Exclude this')+
      // A reaction from the list stands next to the button of the list. This button only opens it.
      (extra?action(current.reaction,'Remove '+current.reaction):'')+
      action('more','More reactions',reactionIcon('😀')+composerIcon('plus'))+'</span>'+action('close','Cancel (Esc)',composerIcon('close'))+'</div>';
  }
  const tools=toolbar()+(picker?'<div class="emoji-grid" popover="manual" role="group" aria-label="More reactions">'+reactions.map(r=>action(r,r)).join('')+'</div>':'');
  return {tools,action};
};
module.exports.POINT=POINT;
