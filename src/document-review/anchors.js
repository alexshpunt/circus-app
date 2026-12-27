// The two authored pages have stable node paths. Never put DOM nodes in a window snapshot.
function documentAnchor({doc,target,range,pin,x,y,number,stroke,strokes,moment,from,to,point,normal,part,view,place,lost}){
  // Its text is gone from the file, so only the old place is known.
  if(lost)return lost;
  if(place)return place;
  // All marks of one picture have the same object, so the picture is there only once.
  const shot=doc.shot&&{shot:doc.shot};
  if(doc.model)return {point,normal,part,view,number};
  if(doc.sound)return {from,to,number};
  const frame=doc.film&&{moment};
  if(strokes)return {strokes,...frame,...shot};
  if(pin)return {x,y,number,...frame,...shot,...(stroke&&{strokes:[stroke]})};
  function path(node){
    const steps=[];
    while(node!==doc.page){
      const parent=node.parentNode;
      steps.unshift(Array.prototype.indexOf.call(parent.childNodes,node));
      node=parent;
    }
    return steps;
  }
  const anchor={target:path(target)};
  if(range){
    anchor.start=[path(range.startContainer),range.startOffset];
    anchor.end=[path(range.endContainer),range.endOffset];
  }
  return anchor;
}
// A file of the disk says so: its view finds its marks before it has the file.
const documentMark=a=>({artifact:a.doc.name,disk:(a.doc.host||a.doc).disk,picture:!!a.pin&&!a.doc.sound,passage:a.passage,scope:a.scope,quote:a.quote,
  ...(a.code!==undefined&&{code:a.code,words:!!a.range}),anchor:documentAnchor(a)});
function restoreDocumentNote(docs,mark){
  const doc=docs.find(d=>d.name===mark.artifact);
  if(!doc)return;
  if(mark.anchor.shot)return doc.shots?.restore(doc,mark);
  if(doc.image)return doc.image.restore(mark);
  const {target,start,end}=mark.anchor;
  const resolve=path=>path.reduce((node,i)=>node?.childNodes[i],doc.page);
  const note={doc,mark,quote:mark.quote,scope:mark.scope,target:resolve(target)||doc.page,
    text:mark.sent?'':mark.comment,messages:[]};
  if(start&&end){
    const from=resolve(start[0]),to=resolve(end[0]);
    if(from&&to){
      const range=new Range();
      range.setStart(from,Math.min(start[1],from.length??from.childNodes.length));
      range.setEnd(to,Math.min(end[1],to.length??to.childNodes.length));
      // A billing change can replace the selected price. Keep the comment, not a false highlight.
      // The quote has the line breaks of the page, the range does not.
      const plain=text=>text.replace(/\s/g,'');
      if(plain(range.toString())===plain(mark.quote))note.range=range;
    }
  }
  return note;
}
