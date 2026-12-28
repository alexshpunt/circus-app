// Files inside a comment, on the same shelf as in the composer. Paste them into the popup or drop them on it.
module.exports=function commentAttachments(box,{draftEditor,target,changed}){
  const field=()=>box.querySelector('textarea');
  const shelf=draftEditor.attachmentShelf({remove(index){
    const comment=target();
    update(comment.attachments.filter((_,i)=>i!==index));
  }});
  function paint(){
    const input=field(),comment=target();
    if(!input||!comment)return;
    if(shelf.element.nextSibling!==input)input.before(shelf.element);
    shelf.paint(input.hidden?[]:comment.attachments||[]);
  }
  function update(list){
    target().attachments=list;
    paint();changed();field().focus({preventScroll:true});
  }
  const open=()=>field()&&!field().hidden;
  function receive(e,data){
    const files=[...data?.files||[]];
    if(!files.length)return;
    e.preventDefault();e.stopPropagation();
    if(open())update([...target().attachments||[],...files.map(draftEditor.attachFile)]);
  }
  box.addEventListener('paste',e=>receive(e,e.clipboardData));
  box.addEventListener('dragover',e=>{
    if(!e.dataTransfer?.types.includes('Files'))return;
    e.preventDefault();e.stopPropagation();
    e.dataTransfer.dropEffect=open()?'copy':'none';
    box.classList.toggle('receiving',!!open());
  });
  box.addEventListener('dragleave',e=>{if(!box.contains(e.relatedTarget))box.classList.remove('receiving')});
  box.addEventListener('drop',e=>{box.classList.remove('receiving');receive(e,e.dataTransfer)});
  // The same shelf without crosses, such as in a sent comment.
  function show(list){
    const {element,paint}=draftEditor.attachmentShelf({});
    paint(list);
    return element;
  }
  return {paint,show};
};
