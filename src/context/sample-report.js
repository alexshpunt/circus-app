// Sample of what a harness reports about its context. For Pi and Claude Code it has the parts with their text, for others only a total.
const shortened='\n\n[Sample text, shortened for the prototype]';
const contextSample=[
  {kind:'prompt',name:'System prompt',items:[
    ['Base prompt',2840,'You are a coding assistant. Help the user inspect files, run commands and change code.\n\nRules:\n- Be concise.\n- Show file paths clearly.\n- Edit files with the edit tools, not with shell commands.'+shortened],
    ['Date and working folder',60,'Current date: 2026-01-01\nWorking folder: ~/dev/circus']]},
  {kind:'tools',name:'Tools',items:[
    ['browser',5920,'Open a page, read it as text, click, type and take a screenshot.\n\nParameters: action, url, target, text, timeout'+shortened],
    ['bash',2110,'Run a shell command and return its output.\n\nParameters: command, cwd, timeout'+shortened],
    ['edit',1890,'Replace an exact piece of text in a file.\n\nParameters: path, old, new'+shortened],
    ['web_search',1640,'Search the web and return the first results.\n\nParameters: query, limit'+shortened],
    ['read',1260,'Read a file or list a folder.\n\nParameters: path, offset, limit'+shortened],
    ['write',430,'Create a file or replace its content.\n\nParameters: path, content'+shortened]]},
  {kind:'files',name:'Instruction files',items:[
    ['~/.pi/agent/AGENTS.md',4120,'# Role\n\nYou own the result from research to verification.\n\n# Git\n\nCommit and push at each milestone. Never rewrite pushed history.'+shortened],
    ['AGENTS.md',2960,'# Circus\n\nOne window owns one session. Work only on the local machine. No tracked file may exceed 1,000 lines.'+shortened]]},
  {kind:'skills',name:'Skills',items:[
    ['design-interfaces',420,'Use when you design, build or change a graphical interface.'],
    ['write-tests',310,'Use when you write or change tests.'],
    ['fix-bug',240,'Use when you fix a bug.']]},
];
const plainText=html=>Object.assign(document.createElement('template'),{innerHTML:html||''}).content.textContent;

function contextMessages(){
  const talk=[],results=[],agent=HH().name;
  const size=text=>Math.ceil(text.length/4);
  const add=(list,name,detail,text)=>{if(text)list.push({id:list.length,name,detail,text,tokens:size(text)})};
  // Claude Code tells only that the model thought, and how much.
  const isHidden=st.harness==='claude';
  // A compaction replaces everything before the first message that it kept.
  let first=0,summary='';
  turns.forEach((turn,index)=>{
    for(const entry of compactEntries(turn))if(entry.summary){summary=entry.summary;first=entry.firstKept??index+1}
  });
  add(talk,'Summary','Context compacted',summary);
  for(const turn of turns.slice(first)){
    const live=turn===turns.at(-1)&&st.running&&!compaction;
    add(talk,'You',turn.user,turn.user);
    // The harness reports again when the reply is ready, not during it.
    if(live)continue;
    for(const thought of turn.thoughts||[]){
      add(talk,'Thinking',thought.text,thought.text);
      if(isHidden&&thought.text)Object.assign(talk.at(-1),{detail:'Text hidden',text:''});
    }
    for(const {text} of turn.responses||[])add(talk,agent,text,text);
    if(turn.reply)add(talk,agent,plainText(turn.reply),plainText(turn.reply));
    for(const call of turn.tools)add(results,call.name,call.hint||call.args||call.query||'',call.result||plainText(call.out));
  }
  return [{kind:'talk',name:'Conversation',items:talk},{kind:'results',name:'Tool results',items:results}];
}

function sampleReport(){
  const hasParts=['pi','claude'].includes(st.harness);
  const limit=st.harness==='antigravity'?undefined:(modelCatalog.find(st.model).size??272)*1000;
  const capacity=limit??200000;
  const fixed=contextSample.map(part=>({...part,
    items:part.items.map(([name,tokens,text],id)=>({id,name,tokens,text}))}));
  const parts=[...fixed,...contextMessages()].filter(part=>part.items.length);
  const total=items=>items.reduce((sum,{tokens})=>sum+tokens,0);
  // A long recording can hold more than one context window.
  const spare=capacity*.6,messages=total(parts.slice(fixed.length).flatMap(part=>part.items));
  if(messages>spare)for(const part of parts.slice(fixed.length)){
    for(const entry of part.items)entry.tokens=Math.ceil(entry.tokens*spare/messages);
  }
  for(const part of parts){
    part.tokens=total(part.items);
    part.items.sort((a,b)=>b.tokens-a.tokens);
  }
  parts.sort((a,b)=>b.tokens-a.tokens);
  const used=total(parts),percent=used/capacity*100;
  return {percent,used:limit&&used,limit,parts:hasParts?parts:undefined};
}
