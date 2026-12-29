module.exports=function createFormatter({chatPlaces,quoteMarkdown,feedbackText,attachPicture}){
  function quoteRuns(mark){
    // The agent gets the lines of a diff, and the marked words if they are only a part of a line.
    if(mark.code!==undefined)return [{text:mark.artifact+' · '+mark.scope},...(mark.words?[{text:'\n'},{text:mark.quote,bold:true}]:[]),{code:mark.code}];
    if(mark.artifact)return [{text:[mark.artifact,mark.scope].filter(Boolean).join(' · ')+'\n'},{text:mark.quote,bold:true}];
    return chatPlaces.quoteRuns(mark);
  }
  // The annotations of a content with an order, such as a video or a sound, go together in this order.
  function inOrder(batch){
    const ordered=Map.groupBy(batch.filter(mark=>mark.order!=null),mark=>mark.artifact);
    return batch.flatMap(mark=>{
      if(mark.order==null)return [mark];
      const all=ordered.get(mark.artifact)||[];
      ordered.delete(mark.artifact);
      return all.toSorted((a,b)=>a.order-b.order);
    });
  }
  function formatBatch(batch){
    // Each picture goes once, before its first annotation. A content can have several pictures, such as the frames of a video.
    const pictures=new Set(),picture=require('./quoted-picture').keyOf;
    return inOrder(batch).map(mark=>{
      const parts=[quoteMarkdown(quoteRuns(mark)),mark.about,feedbackText(mark),
        ...(mark.attachments||[]).map(require('./core').voice.write)];
      if(mark.picture&&!pictures.has(picture(mark))){
        pictures.add(picture(mark));
        parts.unshift(attachPicture(batch.filter(item=>picture(item)===picture(mark))));
      }
      return parts.filter(Boolean).join('\n\n');
    }).join('\n\n');
  }
  return {formatBatch,quoteRuns};
}
