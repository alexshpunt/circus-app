// What a harness reports about its context. The window only draws it: a missing part, size or text stays missing.
const contextReport=(()=>{
  const PARTS={prompt:'System prompt',tools:'Tools',files:'Instruction files',skills:'Skills',talk:'Conversation',results:'Tool results'};
  const nameOf=({role,name})=>({user:'You',assistant:HH().name,thinking:'Thinking',summary:'Summary'})[role]??name;
  // A message has no other short text than its first words. A provider can count thinking that it does not show.
  const detailOf=(kind,{detail,role,text})=>detail??(role==='thinking'&&!text?'Text hidden':kind==='talk'?text.slice(0,200):undefined);
  const total=items=>items.reduce((sum,{tokens})=>sum+tokens,0);
  const bySize=(a,b)=>b.tokens-a.tokens;
  let last,drawn;
  // A long session has thousands of items, and the chat draws many times with the same report.
  function readParts(report){
    if(report===last)return drawn;
    last=report;
    drawn=report.parts.filter(({kind})=>PARTS[kind]).map(({kind,items})=>(
      {kind,name:PARTS[kind],tokens:total(items),items:items.map((item,id)=>({...item,id,name:nameOf(item),detail:detailOf(kind,item)})).sort(bySize)})).sort(bySize);
    return drawn;
  }
  return function contextReport(){
    if(!real)return sampleReport();
    const {report,isReading}=real.context(!!panels?.shows('docUsage')),usage=real.usage()??{used:0};
    const parts=report&&readParts(report),limit=report?.size??usage.size;
    // Pi does not know the total between a compaction and its next answer.
    const used=report?report.used??total(parts):usage.used;
    return {percent:limit?used/limit*100:0,used:limit&&used,limit,parts,isReading};
  };
})();
