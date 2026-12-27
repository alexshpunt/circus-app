// Agents write scripts in a few dense lines. This breaks them into statements for reading.
// It changes only the space between tokens. If anything else differs, the reader gets the original.
const scriptFormats=new Map();
function formatScript(source,width=72){
  if(!scriptFormats.has(source)){
    let text=source;
    try{
      const result=printStatements(scriptTree(source),0,width);
      const bare=code=>scriptTokens(code).filter(token=>token.type!=='space').map(token=>token.text).join('\0');
      if(bare(result)===bare(source))text=result;
    }catch{/* Unfinished or unusual code stays as it was written. */}
    scriptFormats.set(source,text);
  }
  return scriptFormats.get(source);
}

// Brackets become groups: {open, items, close}. Each item knows how many line breaks came before it.
function scriptTree(source){
  const root={items:[]},stack=[root];let lines=0,last;
  for(const token of scriptTokens(source)){
    if(token.type==='space'){lines+=token.text.split('\n').length-1;continue}
    const parent=stack.at(-1);
    const item={...token,lines,value:endsValue(last)};
    lines=0;
    if(token.type==='mark'&&'([{'.includes(token.text)){
      const before=parent.items.at(-1);
      const group={...item,open:token.text,items:[],
        block:token.text==='{'&&(!before||before.open==='('||/^(=>|;|else|try|finally|do)$/.test(before.text)||before.block)};
      parent.items.push(group);stack.push(group);
    }else if(token.type==='mark'&&')]}'.includes(token.text)){
      if(stack.length<2||'([{'.indexOf(parent.open)!==')]}'.indexOf(token.text))throw new Error('Unbalanced brackets');
      parent.close=token.text;parent.text=token.text;stack.pop();
    }else parent.items.push(item);
    if(token.type!=='comment')last=token;
  }
  if(stack.length>1)throw new Error('Unbalanced brackets');
  return root.items;
}

const statementWords=/^(if|for|while|try|function|class|switch|do)$/;
function splitStatements(items){
  const statements=[];let current;
  items.forEach((item,n)=>{
    const before=items[n-1];
    if(item.type==='comment'&&!current&&!item.lines&&statements.length)return statements.at(-1).push(item);
    if(current&&startsStatement(current,before,item))current=undefined;
    if(!current)statements.push(current=[]);
    current.push(item);
    if(item.text===';'||item.type==='comment'&&(item.text.startsWith('//')||current.length===1))current=undefined;
  });
  return statements;
}
function startsStatement(current,before,item){
  if(/^(else|catch|finally)$/.test(item.text)&&item.type==='word')return false;
  if(before.block&&statementWords.test(current[0].text)&&item.text!==';')return true;
  const continues=item.type==='mark'&&!item.open&&!/^(!|\+\+|--|~)$/.test(item.text);
  return item.lines>0&&!continues&&(before.close||endsValue(before))&&!(item.open==='{'&&item.block);
}

const indented=(depth,text)=>'  '.repeat(depth)+text;
function printStatements(items,depth,width){
  return splitStatements(items).map((statement,n)=>
    (n&&statement[0].lines>1?'\n':'')+indented(depth,printItems(statement,depth,width,depth*2))).join('\n');
}
// Between two items: a space or nothing. A question mark waits for its colon.
function spaceBetween(before,item,choices){
  if(!before)return '';
  const p=before.close??before.text,n=item.open??item.text;
  const keyword=before.type==='word'&&scriptWords.has(p)&&!/^(this|super|import|function)$/.test(p);
  if(item.type==='comment'||before.type==='comment')return ' ';
  if(item.type==='mark'&&!item.open&&/^([,;.]|\?\.)$/.test(n))return '';
  if(before.type==='mark'&&!before.close&&/^([.!~#]|\?\.|\.\.\.)$/.test(p)||before.unary)return '';
  if(n===':'&&item.type==='mark')return choices>0?' ':'';
  if(/^(\+\+|--)$/.test(n)&&item.value||/^(\+\+|--)$/.test(p)&&!before.value)return '';
  if(n==='('||n==='['&&!item.type.includes('string')){
    if(item.open)return before.type==='word'?(keyword?' ':''):before.close&&!before.block||before.type==='string'||before.type==='template'?'':' ';
  }
  if(item.type==='template'&&before.type==='word'&&!keyword)return '';
  return ' ';
}
function flatItems(items){
  let choices=0;
  return items.map((item,n)=>{
    const space=spaceBetween(items[n-1],item,choices);
    if(item.type==='mark'&&!item.open)choices+=item.text==='?'?1:item.text===':'&&choices?-1:0;
    return space+(item.open?flatGroup(item):item.text);
  }).join('');
}
function flatGroup(group){
  const inner=flatItems(group.items);
  return group.open==='{'&&inner?`{ ${inner} }`:group.open+inner+group.close;
}
function mustBreak(group){
  return group.items.some(item=>item.type==='comment'&&item.text.startsWith('//')||item.open&&mustBreak(item))||
    group.block&&splitStatements(group.items).length>1;
}
function printItems(items,depth,width,column){
  let text='',choices=0;
  // The blocks of one statement, such as try and catch, break together.
  const apart=items.filter(item=>item.block).length>1&&column+flatItems(items).length>width;
  items.forEach((item,n)=>{
    text+=spaceBetween(items[n-1],item,choices);
    if(item.type==='mark'&&!item.open)choices+=item.text==='?'?1:item.text===':'&&choices?-1:0;
    const at=text.includes('\n')?text.length-text.lastIndexOf('\n')-1:column+text.length;
    text+=item.open?printGroup(item,depth,apart&&item.block?0:width,at,width):item.text;
  });
  return text;
}
function printGroup(group,depth,limit,column,width=limit){
  if(!group.items.length)return group.open+group.close;
  const flat=flatGroup(group);
  if(limit&&!mustBreak(group)&&(column+flat.length<=limit||flat.length<24))return flat;
  if(group.block)return '{\n'+printStatements(group.items,depth+1,width)+'\n'+indented(depth,'}');
  const parts=[[]];
  for(const item of group.items){
    parts.at(-1).push(item);
    if(item.text===','&&item.type==='mark')parts.push([]);
  }
  if(!parts.at(-1).length)parts.pop();
  // The last argument is often a function or an object. It breaks inside, and the call stays in one line.
  const last=parts.at(-1).at(-1),head=group.items.slice(0,-1);
  if(group.open==='('&&last.open&&last.open!=='('&&!head.some(item=>item.open&&mustBreak(item))&&column+flatItems(head).length<width-8)
    return '('+printItems(group.items,depth,width,column+1)+')';
  return group.open+'\n'+parts.map(part=>indented(depth+1,printItems(part,depth+1,width,depth*2+2))).join('\n')+'\n'+indented(depth,group.close);
}
