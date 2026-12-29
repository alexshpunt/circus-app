const {TextSelection,NodeSelection}=require('prosemirror-state');
const {closeHistory}=require('prosemirror-history');
const {DOMSerializer}=require('prosemirror-model');

// A quote from a reply is one leaf. Hand-written Markdown quotes remain editable.
const spec={
  group:'block',atom:true,attrs:{runs:{}},
  leafText:node=>node.attrs.runs.map(run=>run.text??run.code).join(''),
  toDOM(node){
    const schema=node.type.schema;
    const dom=DOMSerializer.fromSchema(schema).serializeNode(block(schema,node.attrs.runs));
    dom.contentEditable='false';
    dom.className='reply-quote';
    return dom;
  }
};

function remove(direction){
  return (state,dispatch)=>{
    const {selection}=state;
    const {$from,empty}=selection;
    let pos;
    if(selection instanceof NodeSelection&&selection.node.type===state.schema.nodes.reply_quote){
      pos=selection.from;
    }else{
      if(!empty||$from.depth!==1)return false;
      if(direction<0){
        if($from.parentOffset!==0)return false;
        pos=$from.before()-1;
      }else{
        if($from.parentOffset!==$from.parent.content.size)return false;
        pos=$from.after();
      }
      if(pos<0||state.doc.nodeAt(pos)?.type!==state.schema.nodes.reply_quote)return false;
    }
    if(dispatch)dispatch(closeHistory(state.tr).delete(pos,pos+1).scrollIntoView());
    return true;
  };
}

function block(schema,runs){
  const n=schema.nodes,m=schema.marks;
  const paragraphs=[];
  let content=[];
  // Lines of a diff are a code block, so that they keep their spaces and signs.
  for(const {text,bold,code} of runs){
    if(code!==undefined){
      if(content.length)paragraphs.push(n.paragraph.create(null,content));
      content=[];
      paragraphs.push(n.code_block.create({params:'diff'},schema.text(code)));
      continue;
    }
    for(const token of text.split(/(\n+)/)){
      if(token.startsWith('\n\n')){
        paragraphs.push(n.paragraph.create(null,content));
        content=[];
      }else if(token==='\n')content.push(n.hard_break.create());
      else if(token)content.push(schema.text(token,bold?[m.strong.create()]:[]));
    }
  }
  if(content.length||!paragraphs.length)paragraphs.push(n.paragraph.create(null,content));
  return n.blockquote.create(null,paragraphs);
}

function create({schema,serializer,input,active,open,getView}){
  const n=schema.nodes;
  function quoteMarkdown(runs){
    const quote=block(schema,runs);
    return serializer.serialize(n.doc.create(null,quote));
  }
  function insertQuote(runs){
    if(!runs.length)return;
    const wasActive=active(),text=input.value;
    const offset=input.selectionDirection==='backward'?input.selectionStart:input.selectionEnd;
    if(!wasActive)open();
    const view=getView();
    if(!wasActive){
      // A prefix parsed as Markdown can lose spaces immediately before the caret.
      // The attachments of the draft can stand in a paragraph before the text.
      const doc=view.state.doc,last=doc.lastChild;
      if(last.isTextblock&&last.textContent===text){
        view.dispatch(view.state.tr.setSelection(TextSelection.create(doc,doc.content.size-last.nodeSize+1+offset)));
      }
    }
    const quote=n.reply_quote.create({runs});
    const {$head:caret}=view.state.selection;
    // Split only the containing block. Keep both sides, including formatting.
    const from=caret.depth?caret.before(1):caret.pos;
    const to=caret.depth?caret.after(1):caret.pos;
    const blocks=[];
    let answer=from+quote.nodeSize+1;
    if(caret.depth && caret.pos-from>caret.depth){
      const left=caret.node(1).cut(0,caret.pos-from-1);
      blocks.push(left);
      answer+=left.nodeSize;
    }
    blocks.push(quote,n.paragraph.create());
    if(caret.depth && to-caret.pos>caret.depth){
      blocks.push(caret.node(1).cut(caret.pos-from-1));
    }
    const tr=closeHistory(view.state.tr).replaceWith(from,to,blocks);
    tr.setSelection(TextSelection.create(tr.doc,answer));
    view.focus();
    view.dispatch(tr.scrollIntoView());
    view.dispatch(closeHistory(view.state.tr));
  }
  // Takes these quotes out in one step for Undo, each with the empty line after it.
  function removeQuotes(list){
    if(!active())return;
    const view=getView(),keys=list.map(runs=>JSON.stringify(runs)),tr=closeHistory(view.state.tr);
    for(;;){
      let found;
      tr.doc.forEach((node,pos,index)=>{if(node.type===n.reply_quote&&keys.includes(JSON.stringify(node.attrs.runs)))found??={pos,index}});
      if(!found)break;
      const {pos,index}=found,next=tr.doc.maybeChild(index+1);
      if(tr.doc.childCount===1)tr.replaceWith(pos,pos+1,n.paragraph.create());
      else tr.delete(pos,pos+1+(next?.type===n.paragraph&&!next.content.size&&tr.doc.childCount>2?next.nodeSize:0));
    }
    if(!tr.docChanged)return;
    view.focus();
    view.dispatch(tr);
  }
  return {insertQuote,quoteMarkdown,removeQuotes};
};

module.exports={spec,block,create,remove};
