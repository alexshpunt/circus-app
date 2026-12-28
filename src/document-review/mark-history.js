// The marks of a sound or a 3D model: their place in the draft and one history for Undo.
// `fields` are the properties that say where a mark is.
const {onlyQuoted}=require('document-review/mark-uses'),{markOf}=require('annotations/places');

module.exports=({doc,annotations,isOn,close,refresh,put,fields,documents})=>{
  const back=[],forward=[];
  let last=[],sent=0,quiet=false;
  const own=()=>annotations.filter(a=>a.doc===doc);

  function save(a,values={}){
    a.mark??={};
    Object.assign(a.mark,markOf(a),{sent:false},values);
    documents.commit(a.mark);
  }
  function drop(a){
    if(a.mark)documents.remove(a.mark);
    if(a.quoted)documents.unquote(a);
    const at=annotations.indexOf(a);
    if(at>=0){a.row?.remove();annotations.splice(at,1)}
  }
  // Undo returns the places and the texts. What was sent stays sent, so the history starts again.
  const state=()=>own().filter(a=>!a.mark?.sent&&!onlyQuoted(a)).map(a=>({a,place:Object.fromEntries(fields.map(name=>[name,a[name]])),
    draft:!!a.mark,reaction:a.mark?.reaction,text:a.mark?a.mark.comment:a.text}));
  const key=list=>JSON.stringify(list.map(({a,...rest})=>({...rest,number:a.number})));
  function record(){
    if(quiet)return;
    // Without comments there is nothing to return to.
    if(!isOn()){back.length=forward.length=sent=0;last=[];return}
    const done=own().filter(a=>a.mark?.sent).length,next=state();
    if(done!==sent){back.length=forward.length=0;sent=done}
    else if(key(next)!==key(last)){back.push(last);forward.length=0}
    last=next;
  }
  function step(from,to){
    close();
    if(!from.length)return;
    const next=from.pop();
    to.push(last);quiet=true;
    for(const {a} of state())if(!next.some(entry=>entry.a===a)){
      if(!a.quoted){drop(a);continue}
      if(a.mark)documents.remove(a.mark);
      a.text='';
    }
    for(const {a,place,draft,reaction,text} of next){
      if(!annotations.includes(a)){a.row=null;annotations.push(a)}
      Object.assign(a,place,{text});put(a);
      if(draft)save(a,{reaction,comment:text});
      else if(a.mark){
        documents.remove(a.mark);a.text=text;
        if(!annotations.includes(a)){a.row=null;annotations.push(a)}
      }
    }
    quiet=false;last=state();refresh();
  }
  return {
    own,save,drop,record,
    undo:()=>step(back,forward),redo:()=>step(forward,back),
    counts:()=>[back.length,forward.length],
    // Undo and Redo with the keys, in any keyboard layout.
    keydown(e){
      if(!(e.ctrlKey||e.metaKey)||e.altKey||!['KeyZ','KeyY'].includes(e.code))return;
      e.shiftKey||e.code==='KeyY'?step(forward,back):step(back,forward);
      e.preventDefault();e.stopPropagation();
    }
  };
};
