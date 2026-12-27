// `documents` is where the comments go: the message (annotations/collection.js) or another place (annotations/target.js).
function reviewThread({stage,refresh,close,annotations,documents}){
  const selectionTools=require('annotations/toolbar');
  const box=document.createElement('div');
  box.className='format-menu feedback-popup review-thread';
  box.hidden=true;
  // In the top layer, so that the user can drag it out of the panel.
  box.popover='manual';
  box.innerHTML=`<div class="review-tools"></div>
    <div class="review-edit">
      <div class="thread-body" aria-live="polite"></div>
      <div class="thread-status" role="status"></div>
      <textarea rows="2" aria-label="Comment or question" placeholder="Comment or ask a question…"></textarea>
      <div class="edit-actions">
        <button class="minibtn" data-review="ask" title="Ask here (Ctrl+Enter)">Ask agent</button>
        <button class="minibtn" data-review="save"></button>
        <button class="mainbtn" data-review="send" title="Send only this comment to chat">Send now</button>
      </div>
    </div>`;
  stage.append(box);
  const find=s=>box.querySelector(s);
  const tools=find('.review-tools'),edit=find('.review-edit');
  const body=find('.thread-body'),status=find('.thread-status');
  const input=find('textarea'),actions=find('.edit-actions');
  const saveButton=find('[data-review=save]');
  saveButton.title=documents.hint;
  find('[data-review=send]').hidden=!documents.sends;
  const menuPlace=require('document-review/menu-place'),{uses}=require('document-review/mark-uses');
  let current,expanded,picker,over,side;
  const reactions=require('annotations/reaction-list')(box,()=>picker=false);
  const popup=require('annotations/popup-frame')(box,()=>position(true));
  const attachments=require('annotations/comment-attachments')(box,{draftEditor,target:()=>current,changed(){
    if(current.error){current.error='';current.retry=null;status.replaceChildren()}
    position(true);
  }});
  // While the field grows, the box stays on its side of the target.
  function position(keepSide=false){
    if(!current||!stage.clientHeight)return;
    if(popup.place())return reactions.place();
    const {target,range,rows,around}=current;
    const frame=stage.getBoundingClientRect();
    if(around){
      const zoom=frame.width/stage.clientWidth,width=box.offsetWidth*zoom,height=box.offsetHeight*zoom;
      // The menu stays in the panel. One that is larger than the panel uses the window.
      const fits=(low,high,length,most)=>high-low-12>=length?[low+6,high-6]:[6,most-6];
      const [left,right]=fits(frame.left,frame.right,width,innerWidth),[top,bottom]=fits(frame.top,frame.bottom,height,innerHeight);
      const spot=menuPlace({width,height,room:{left,top,right,bottom},...around(expanded)},keepSide&&side);
      side=spot.side;
      box.style.left=spot.left/zoom+'px';box.style.top=spot.top/zoom+'px';
      return reactions.place();
    }
    const rects=Array.from(range?.getClientRects()||rows?.map(row=>row.getBoundingClientRect())||[]).filter(r=>r.width&&r.bottom>frame.top&&r.top<frame.bottom);
    const anchor=rects[0]||target.getBoundingClientRect();
    const zoom=frame.width/stage.clientWidth;
    const left=(anchor.left+anchor.width/2-frame.left)/zoom-box.offsetWidth/2;
    const start=(anchor.top-frame.top)/zoom,end=((rects.at(-1)||anchor).bottom-frame.top)/zoom;
    const above=start-box.offsetHeight-7,below=end+7;
    const bottom=stage.clientHeight-box.offsetHeight-6;
    if(!keepSide)over=above>=6||below>bottom&&start>stage.clientHeight-end;
    const y=over?above:below;
    const put=(at,length,room)=>Math.max(6,Math.min(at,room/zoom-length-6))+'px';
    box.style.left=put(frame.left/zoom+Math.max(6,Math.min(stage.clientWidth-box.offsetWidth-6,left)),box.offsetWidth,innerWidth);
    box.style.top=put(frame.top/zoom+Math.max(6,Math.min(bottom,y)),box.offsetHeight,innerHeight);
    reactions.place();
  }
  const layout=new ResizeObserver(sizes=>position(sizes.every(size=>size.target===box)));
  layout.observe(stage);layout.observe(box);
  stage.addEventListener('scroll',e=>{
    if(!current||e.target!==(current.doc.scroller||current.doc.page))return;
    const r=(current.range||current.target).getBoundingClientRect(),frame=stage.getBoundingClientRect();
    if(!expanded&&(r.bottom<frame.top||r.top>frame.bottom))close();else position();
  },true);
  const focus=()=>input.focus({preventScroll:true});
  const canAsk=a=>(a.doc.host||a.doc).answer!==false;
  const remember=a=>{if(!annotations.includes(a))annotations.push(a)};
  function forget(a){
    const at=annotations.indexOf(a);
    if(uses(a)||at<0)return;
    a.row?.remove();a.row=null;annotations.splice(at,1);
  }
  // The user quoted a mark, or changed the message with its quotes.
  function quoted(a,count){
    a.quoted=count;
    if(count)remember(a);
    else{if(a===current&&!uses(a))close();forget(a)}
    refresh();
  }
  function line(label,value){
    const p=document.createElement('p'),name=document.createElement('b');
    name.textContent=label;
    p.append(name,' ',value);body.append(p);
  }
  function action(label,fn){
    const button=document.createElement('button');
    button.className='minibtn';button.textContent=label;button.onclick=fn;status.append(button);
  }
  function paintTools(){
    tools.innerHTML=selectionTools(composerIcon,current,expanded,picker,!!documents.quote).tools;
    box.classList.toggle('wide',expanded);
    box.classList.toggle('format-bar',!expanded);
    edit.hidden=!expanded;
    position();
  }
  function draw(a){
    refresh();
    if(a!==current)return;
    paintTools();
    if(!expanded)return;
    const editing=a.mark&&!a.mark.sent;
    body.replaceChildren();status.replaceChildren();
    for(const {question,answer,attachments:shown} of a.messages){
      line('You',question);if(shown?.length)body.append(attachments.show(shown));line('Agent',answer);
    }
    if(a.mark?.sent){
      line('Sent to chat',[a.mark.reaction,a.mark.comment].filter(Boolean).join(' ')||a.quote);
      if(a.mark.attachments?.length)body.append(attachments.show(a.mark.attachments));
    }
    saveButton.textContent=(editing?'Update ':'Add to ')+documents.name;
    input.value=a.text;
    input.hidden=actions.hidden=!!a.job;
    // A chat with a real agent has no separate answers next to a document.
    find('[data-review=ask]').hidden=!canAsk(a);
    attachments.paint();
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
      if(editing||a.quoted)status.append(editing?'In '+documents.name:'Quoted');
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
    position();
    body.scrollTop=body.scrollHeight;
  }
  function askHere(a,explain){
    const question=a.question=explain?'Explain this':a.text.trim();
    remember(a);
    const job=clock.after(()=>{
      if(a.job!==job)return;
      a.job=null;
      if(disconnected||connecting||!navigator.onLine)a.error='No connection. Question not sent.';
      else{
        const draft=a.mark&&!a.mark.sent&&a.mark;
        a.messages.push({question,answer:(a.doc.answer||pricingAnswer)(a,question),attachments:explain?[]:a.attachments});
        if(!explain){a.text=draft?draft.comment:'';a.attachments=draft?draft.attachments:[]}
        a.retry=null;
      }
      draw(a);
    },1050);
    a.job=job;draw(a);
  }
  function send(mode){
    const a=current;
    if(!a||a.job)return;
    a.error='';a.retry=mode;
    if(mode==='explain')return askHere(a,true);
    if(!a.text.trim()&&(mode==='ask'||!a.reaction&&!a.attachments?.length)){
      a.error='Enter a comment or question.';a.retry=null;draw(a);focus();return;
    }
    if(mode==='ask')return askHere(a,false);
    if(mode==='send'&&(connecting||disconnected||speechMode||!navigator.onLine)){
      a.error=speechMode?'End the voice call to send.':'No connection. Comment not sent.';
      draw(a);return;
    }
    if(!a.mark||a.mark.sent)a.mark=documentMark(a);
    const mark=a.mark;
    mark.reaction=a.reaction;
    mark.comment=a.text.trim();
    mark.attachments=a.attachments;
    mark.sent=mode==='send';
    if(mark.sent)a.attachments=[];
    a.text=mark.sent?'':mark.comment;
    a.retry=null;
    remember(a);
    close();getSelection().removeAllRanges();
    documents.commit(mark);
    // A picture or a diff often gets several comments in a row.
    if(!a.pin&&!a.doc.changes)panels.closeIfCompact();
    if(panels.currentPane())a.doc.page.focus({preventScroll:true});
  }
  function dismiss(){
    const page=current.doc.page;
    close();getSelection().removeAllRanges();page.focus({preventScroll:true});
  }
  function comment(){
    expanded=true;picker=false;getSelection().removeAllRanges();draw(current);
    if(!current.job)focus();
  }
  // Back to the small menu. The text stays for the next time.
  function fold(){
    expanded=picker=false;popup.reset();draw(current);
    find('[data-act=comment]').focus({preventScroll:true});
  }
  tools.onpointerdown=e=>{if(e.target.closest('button'))e.preventDefault()};
  tools.onclick=e=>{
    const id=e.target.closest('button')?.dataset.act;
    if(!id)return;
    if(id==='close')return dismiss();
    const a=current;
    if(a.job)return;
    if(id==='quote'){
      // The number stays at its place while the message has its quote.
      const mark=a.pin,view=a.doc.host||a.doc;
      // Undo in the message can return this number, so a new mark takes the next one.
      if(mark)view.quotedNumber=Math.max(view.quotedNumber||0,a.number);
      dismiss();
      panels.showChat();
      documents.quote({artifact:a.doc.name,scope:mark?[a.when,'Mark '+a.number].filter(Boolean).join(' · '):a.scope,
        quote:(mark&&!a.stroke&&!a.doc.sound&&!a.doc.model?'Point, ':'')+a.quote,...(a.code!==undefined&&{code:a.code,words:!!a.range}),...((a.doc.shot||a.stroke)&&{anchor:documentAnchor(a)})},mark&&{owner:a,changed:count=>quoted(a,count),sent(gone){
        a.quoted=view.quotedNumber=0;
        if(!gone||a.mark)return;
        a.mark={...documentMark(a),comment:'',sent:true};
        documents.keep(a.mark);
      }});
      return;
    }
    if(id==='comment')return expanded?fold():comment();
    if(id==='more'){
      picker=!picker;paintTools();
      find(picker?'.emoji-grid button':'[data-act=more]').focus({preventScroll:true});return;
    }
    picker=false;
    if(id==='❓'&&canAsk(a)){
      expanded=true;getSelection().removeAllRanges();return send(a.text.trim()&&a.text!==a.mark?.comment?'ask':'explain');
    }
    a.reaction=a.reaction===id?'':id;
    if(expanded){paintTools();focus()}
    else if(!a.reaction&&!a.text&&!a.attachments?.length&&a.mark)documents.remove(a.mark);
    else send('save');
  };
  actions.onclick=e=>{const mode=e.target.closest('button')?.dataset.review;if(mode)send(mode)};
  input.oninput=()=>{
    current.text=input.value;
    if(current.error){current.error='';current.retry=null;status.replaceChildren()}
  };
  input.onkeydown=e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send((e.ctrlKey||e.metaKey)&&canAsk(current)?'ask':'save')}
  };
  function keydown(e){
    if(!current)return false;
    if(e.key==='Escape'&&picker){picker=false;paintTools();find('[data-act=more]').focus();return true}
    if(reactions.key(e)||popup.key(e))return true;
    if(e.key==='Tab'||(tools.contains(e.target)&&['ArrowLeft','ArrowRight'].includes(e.key))){
      const items=Array.from(box.querySelectorAll('button,textarea')).filter(b=>b.getClientRects().length&&!b.disabled);
      const i=items.indexOf(e.target),back=e.shiftKey||e.key==='ArrowLeft';
      items[i<0?(back?items.length-1:0):(i+(back?-1:1)+items.length)%items.length]?.focus({preventScroll:true});
      return true;
    }
    return false;
  }
  return {
    show(a,jump){
      current=a;box.hidden=false;if(!box.matches(':popover-open'))box.showPopover();expanded=jump;picker=false;popup.reset();
      const draft=a.mark&&!a.mark.sent;
      a.reaction=draft?a.mark.reaction:'';
      if(draft&&!a.text)a.text=a.mark.comment;
      if(draft)a.attachments??=a.mark.attachments;
      draw(a);
      if(jump&&!a.job)focus();
    },
    keydown,isOpen:()=>!!current,focus:comment,place:()=>position(),
    hide(){current=null;box.hidden=true;if(box.isConnected)box.hidePopover()}
  };
}
