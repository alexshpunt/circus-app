module.exports=function createFormatter({quoteRange,owner,quoteMarkdown,feedbackText,attachPicture}){
  const sentences=new Intl.Segmenter(undefined,{granularity:'sentence'});
  function excerpt(mark){
    const range=quoteRange(mark);
    const el=range?.startContainer.parentElement;
    const item=el?.closest('li');
    const block=item||el?.closest('p,h1,h2,h3,h4,h5,h6,pre,td,th');
    if(!block||!block.contains(range.endContainer)){
      const text=mark.passage||mark.quote;
      return {text,start:0,end:text.length,from:0,to:text.length};
    }
    const prefix=new Range();
    prefix.selectNodeContents(owner(mark));
    prefix.setEndBefore(block);
    const from=mark.from-prefix.toString().length;
    const to=from+mark.quote.length;
    const text=block.textContent;
    const part={text,start:0,end:text.length,from,to};
    if(item){
      const heading=item.parentElement.previousElementSibling;
      if(heading?.matches('h1,h2,h3,h4,h5,h6')||
         (heading?.matches('p')&&heading.textContent.trim().endsWith(':'))){
        part.heading=heading.textContent.trim();
      }
      return part;
    }
    const bounds=Array.from(sentences.segment(text),({index,segment})=>({
      start:index+segment.length-segment.trimStart().length,end:index+segment.trimEnd().length
    }));
    const first=bounds.findIndex(b=>b.end>from);
    const last=bounds.findLastIndex(b=>b.start<to);
    if(first<0||last<first)return part;
    if(from===bounds[first].start&&to===bounds[last].end)return part;
    part.start=bounds[Math.max(first-1,0)].start;
    part.end=bounds[Math.min(last+1,bounds.length-1)].end;
    return part;
  }
  function quoteRuns(mark){
    // The agent gets the lines of a diff, and the marked words if they are only a part of a line.
    if(mark.code!==undefined)return [{text:mark.artifact+' · '+mark.scope},...(mark.words?[{text:'\n'},{text:mark.quote,bold:true}]:[]),{code:mark.code}];
    if(mark.artifact)return [{text:[mark.artifact,mark.scope].filter(Boolean).join(' · ')+'\n'},{text:mark.quote,bold:true}];
    if(mark.step!==undefined){
      if(mark.whole)return [...(mark.title===mark.quote?[]:[{text:mark.title+'\n'}]),{text:mark.quote,bold:true}];
      // Without the numbers of the lines, which the page has and the user does not select.
      const words=mark.passage||mark.quote;
      return [{text:mark.title+(words.includes('\n')?'':'\n')},words.includes('\n')?{code:words}:{text:words,bold:true}];
    }
    const {text,heading,start,from,to,end}=excerpt(mark);
    const runs=mark.own?[{text:'My message:\n'}]:[];
    if(heading)runs.push({text:heading+'\n'});
    if(start<from)runs.push({text:text.slice(start,from)});
    runs.push({text:text.slice(from,to),bold:true});
    if(to<end)runs.push({text:text.slice(to,end)});
    return runs;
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
    const pictures=new Set(),picture=require('annotations/quoted-picture').keyOf;
    return inOrder(batch).map(mark=>{
      const parts=[quoteMarkdown(quoteRuns(mark)),mark.about,feedbackText(mark),
        ...(mark.attachments||[]).map(src=>'![Attachment]('+src+')')];
      if(mark.picture&&!pictures.has(picture(mark))){
        pictures.add(picture(mark));
        parts.unshift(attachPicture(batch.filter(item=>picture(item)===picture(mark))));
      }
      return parts.filter(Boolean).join('\n\n');
    }).join('\n\n');
  }
  return {formatBatch,quoteRuns};
}
