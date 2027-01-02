// The window of a comment on a content.
const createWindow=require('./window'),menuPlace=require('./menu-place'),{POINT}=require('./toolbar'),sendBlock=require('./send-block');
const {draftEditor,composerIcon,clock,panels,markOf,quoteOf,uses,isOffline,answer,phone}=require('./core');
const cannotReach=()=>isOffline()||!navigator.onLine;

/** documents: where the comments go: the message (collection.js), another place of an extension, or the one of the chosen field (by-field.js). */
module.exports=function reviewThread({stage,refresh,close,annotations,documents}){
  let current;
  const popup=createWindow({parent:stage,draftEditor,composerIcon,quotes:!!documents.quote,
    label:'Comment or question',placeholder:'Comment or ask a question…',
    buttons:[{id:'ask',label:'Ask agent',title:'Ask here (Ctrl+Enter)'},{id:'save'},
      {id:'send',label:'Send now',main:true}],
    comment:()=>current,isBusy:()=>!!current.job,canPoint:()=>!!current&&!!homeOf(current).isLive?.(),
    words:()=>current&&!current.pin&&quoteOf(current).quote||'',place,fill,press,submit:ctrl=>send(!ctrl?'save':canAsk(current)?'ask':documents.sends?'send':'save'),
    typed(text){current.text=text;forgive()},filesChanged:forgive,leave:()=>close()});
  const {box,body,status,input,actions,focus}=popup;
  box.classList.add('review-thread');
  popup.button('send').hidden=!documents.sends;
  function forgive(){
    if(current.error){current.error='';current.retry=null;status.replaceChildren()}
  }
  function place({expanded,kept}){
    if(!current||!stage.clientHeight)return;
    const {target,range,rows,around}=current;
    const frame=stage.getBoundingClientRect(),zoom=frame.width/stage.clientWidth;
    if(around){
      const width=box.offsetWidth*zoom,height=box.offsetHeight*zoom;
      // The menu stays in the panel. One that is larger than the panel uses the window.
      const fits=(low,high,length,most)=>high-low-12>=length?[low+6,high-6]:[6,most-6];
      const [left,right]=fits(frame.left,frame.right,width,innerWidth),[top,bottom]=fits(frame.top,frame.bottom,height,innerHeight);
      const spot=menuPlace({width,height,room:{left,top,right,bottom},...around(expanded)},kept);
      return {side:spot.side,left:spot.left/zoom,top:spot.top/zoom};
    }
    const rects=Array.from(range?.getClientRects()||rows?.map(row=>row.getBoundingClientRect())||[]).filter(r=>r.width&&r.bottom>frame.top&&r.top<frame.bottom);
    return createWindow.besideWords(box,{rects:rects.length?rects:[target.getBoundingClientRect()],frame,zoom,kept});
  }
  function follow(e){
    // Also the text around the document scrolls, such as the chat around a file in an answer.
    if(!current||phone.isPhone||!e.target.contains(current.doc.scroller||current.doc.page))return;
    const r=(current.range||current.target).getBoundingClientRect(),frame=stage.getBoundingClientRect();
    if(!popup.isExpanded()&&(r.bottom<frame.top||r.top>frame.bottom))close();else popup.position();
  }
  stage.addEventListener('scroll',follow,true);
  const homeOf=a=>documents.homeOf?.(a.mark)??documents;
  const canAsk=a=>(a.doc.host||a.doc).answer!==false;
  const remember=a=>{if(!annotations.includes(a))annotations.push(a)};
  function forget(a){
    const at=annotations.indexOf(a);
    if(uses(a)||at<0)return;
    a.row?.remove();a.row=null;annotations.splice(at,1);
  }
  /** Takes a comment off the view with its drawing, also one that the agent already has. */
  function erase(a){
    if(a.job)clock.cancel(a.job);
    Object.assign(a,{job:null,error:'',messages:[],text:'',attachments:[],erased:true});
    if(a===current)close();
    if(a.quoted)documents.unquote(a);
    if(a.mark)documents.remove(a.mark);
    forget(a);refresh();
  }
  // The user quoted a mark, or changed the message with its quotes.
  function quoted(a,count){
    a.quoted=count;
    if(count)remember(a);
    else{if(a===current&&!uses(a))close();forget(a)}
    refresh();
  }
  function line(label,value,reaction){
    const p=document.createElement('p'),name=document.createElement('b');
    name.textContent=label;
    p.append(name,' ');
    if(reaction)p.append(Object.assign(document.createElement('span'),{className:'ui-emoji',textContent:reaction}),value?' ':'');
    p.append(value);body.append(p);
  }
  function action(label,fn){
    const button=document.createElement('button');
    button.className='minibtn';button.textContent=label;button.onclick=fn;status.append(button);
  }
  function draw(a){
    refresh();
    if(a===current)popup.draw();
  }
  function fill(){
    const a=current;
    const editing=a.mark&&!a.mark.sent;
    body.replaceChildren();status.replaceChildren();
    for(const {question,answer,attachments:shown} of a.messages){
      line('You',question);if(shown?.length)body.append(popup.files(shown));line('Agent',answer);
    }
    if(a.mark?.sent){
      line('Sent to chat',a.mark.comment||(a.mark.reaction?'':a.quote),a.mark.reaction);
      if(a.mark.attachments?.length)body.append(popup.files(a.mark.attachments));
    }
    const home=homeOf(a);
    // The same words as over the chat. Only another place than the message has its name here, such as an answer.
    popup.button('save').textContent=home.name==='draft'?(editing?'Update':'Add')+' annotation':(editing?'Update ':'Add to ')+home.name;
    popup.button('save').title=home.hint;
    input.value=a.text;
    input.hidden=actions.hidden=!!a.job;
    // A chat with a real agent has no separate answers next to a document.
    popup.button('ask').hidden=!canAsk(a);
    popup.button('send').title='Send only this comment to chat'+(canAsk(a)?'':' (Ctrl+Enter)');
    input.placeholder=a.messages.length?'Follow up or leave feedback…':'Comment or ask a question…';
    if(a.job){
      line('You',a.question);
      status.append('Asking agent…');
      action('Stop',()=>{
        clock.cancel(a.job);a.job=null;a.error='Stopped.';draw(a);focus();
      });
    }else if(a.error){
      status.append(a.error);
      if(a.retry)action('Retry',()=>send(a.retry));
    }else if(editing||(a.quoted||a.text||a.attachments?.length)&&!a.mark){
      if(editing||a.quoted)status.append(editing?'In '+home.name:'Quoted');
      action(editing||a.quoted?'Remove':'Discard',()=>{
        const page=a.doc.page;
        if(editing){documents.remove(a.mark);page.focus({preventScroll:true});return}
        a.text='';a.attachments=[];
        close();page.focus({preventScroll:true});
        // The quote goes with its mark. The focus is then in the message, where Undo returns both.
        if(a.quoted)documents.unquote(a);
        forget(a);refresh();
      });
    }
    // The agent keeps what it got.
    if(a.mark?.sent&&!a.job)action('Remove',()=>{
      const page=a.doc.page;
      erase(a);page.focus({preventScroll:true});
    });
    body.scrollTop=body.scrollHeight;
  }
  function askHere(a,explain){
    const question=a.question=explain?'Explain this':a.text.trim();
    remember(a);
    const job=clock.after(()=>{
      if(a.job!==job)return;
      a.job=null;
      if(cannotReach())a.error='No connection. Question not sent.';
      else{
        const draft=a.mark&&!a.mark.sent&&a.mark;
        a.messages.push({question,answer:(a.doc.answer||answer)(a,question),attachments:explain?[]:a.attachments});
        if(!explain){a.text=draft?draft.comment:'';a.attachments=draft?draft.attachments:[]}
        a.retry=null;
      }
      draw(a);
    },1050);
    a.job=job;draw(a);
  }
  function write(a,sent){
    if(!a.mark||a.mark.sent)a.mark=markOf(a);
    return Object.assign(a.mark,{reaction:a.reaction,comment:a.text.trim(),attachments:a.attachments,sent});
  }
  /** Adds what the user wrote and did not save. */
  function keepTyped(){
    if(current)remember(current);
    for(const a of [...annotations]){
      const isSaved=a.mark&&!a.mark.sent&&a.mark.comment===a.text?.trim()&&(!a.attachments||a.attachments===a.mark.attachments);
      if(!isSaved&&(a.text?.trim()||a.attachments?.length))documents.commit(write(a,false));
    }
  }
  function send(mode){
    const a=current;
    if(!a||a.job)return;
    if(mode==='save'&&homeOf(a).isLive?.())mode='send';
    a.error='';a.retry=mode;
    if(mode==='explain')return askHere(a,true);
    if(!a.text.trim()&&(mode==='ask'||!a.reaction&&!a.attachments?.length)){
      a.error='Enter a comment or question.';a.retry=null;draw(a);focus();return;
    }
    if(mode==='ask')return askHere(a,false);
    const block=mode==='send'&&sendBlock();
    if(block){
      a.error=block;
      draw(a);return;
    }
    const mark=write(a,mode==='send');
    if(mark.sent)a.attachments=[];
    a.text=mark.sent?'':mark.comment;
    a.retry=null;
    remember(a);
    close();getSelection().removeAllRanges();
    documents.commit(mark);
    // A window without the side panel has views of extensions too.
    if(!a.pin&&!a.doc.takesMany)panels?.closeIfCompact();
    if(panels?.currentPane())a.doc.page.focus({preventScroll:true});
  }
  /** A mark that needs no words, in a conversation. Its lines go as one drawing already, see commit() in collection.js. */
  function point(a){
    if(!a.stroke){
      a.text=a.reaction='';a.attachments=[];
      remember(a);
      documents.commit(write(a,true));
    }
    refresh();
  }
  function dismiss(){
    const page=current.doc.page;
    close();getSelection().removeAllRanges();page.focus({preventScroll:true});
  }
  function press(id){
    if(id==='close')return dismiss();
    const a=current;
    if(id==='quote'){
      // The number stays at its place while the message has its quote.
      const mark=a.pin,view=a.doc.host||a.doc;
      // Undo in the message can return this number, so a new mark takes the next one.
      if(mark)view.quotedNumber=Math.max(view.quotedNumber||0,a.number);
      dismiss();
      panels?.showChat();
      documents.quote(quoteOf(a),mark&&{owner:a,changed:count=>quoted(a,count),sent(gone){
        a.quoted=view.quotedNumber=0;
        if(!gone||a.mark)return;
        a.mark={...markOf(a),comment:'',sent:true};
        documents.keep(a.mark);
      }});
      return;
    }
    if(['ask','save','send'].includes(id))return send(id);
    if(id==='❓'&&canAsk(a)){
      popup.expand(true);
      return send(a.text.trim()&&a.text!==a.mark?.comment?'ask':'explain');
    }
    if(id===POINT&&homeOf(a).isLive?.()){a.reaction=id;return send('send')}
    a.reaction=a.reaction===id?'':id;
    if(popup.isExpanded()){popup.paintTools();focus()}
    else if(!a.reaction&&!a.text&&!a.attachments?.length&&a.mark)documents.remove(a.mark);
    else send('save');
  }
  return {
    point,
    show(a,jump){
      current=a;
      const draft=a.mark&&!a.mark.sent;
      a.reaction=draft?a.mark.reaction:'';
      if(draft&&!a.text)a.text=a.mark.comment;
      if(draft)a.attachments??=a.mark.attachments;
      refresh();popup.show(jump);
      if(jump&&!a.job)focus();
    },
    keydown:e=>!!current&&popup.key(e),isOpen:()=>!!current,isLarge:popup.isExpanded,holds:popup.holds,focus:()=>popup.expand(true),place:()=>popup.position(),
    keepTyped,erase,
    hide(){current=null;popup.hide()},
    remove(){
      stage.removeEventListener('scroll',follow,true);
      popup.remove();
    }
  };
};
