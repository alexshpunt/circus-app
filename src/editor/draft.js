const draftEditor=(()=>{
  const {schema:baseSchema,defaultMarkdownParser:baseParser,defaultMarkdownSerializer:baseSerializer,MarkdownParser,MarkdownSerializer}=require('prosemirror-markdown');
  const {Schema}=require('prosemirror-model');
  const replyQuote=require('editor/quote');
  const schema=new Schema({nodes:baseSchema.spec.nodes.addToEnd('reply_quote',replyQuote.spec),marks:baseSchema.spec.marks.addToEnd('strike',{parseDOM:[{tag:'s'},{tag:'del'}],toDOM:()=>['s',0]})});
  const markdownEngine=require('editor/engine');
  const parser=new MarkdownParser(schema,markdownEngine(),{...baseParser.tokens,s:{mark:'strike'},softbreak:{node:'hard_break'}});
  const serializer=new MarkdownSerializer({...baseSerializer.nodes,
    reply_quote:(state,node)=>baseSerializer.nodes.blockquote(state,replyQuote.block(schema,node.attrs.runs)),
    hard_break:state=>state.write('\n')},{...baseSerializer.marks,strike:{open:'~~',close:'~~',mixable:true,expelEnclosingWhitespace:true}});
  const {EditorState,TextSelection}=require('prosemirror-state');
  const {Slice}=require('prosemirror-model');
  const {EditorView}=require('prosemirror-view');
  const {inputRules,InputRule,textblockTypeInputRule,wrappingInputRule,undoInputRule}=require('prosemirror-inputrules');
  const {history,undo,redo}=require('prosemirror-history');
  const {keymap}=require('prosemirror-keymap');
  const {baseKeymap,chainCommands,toggleMark}=require('prosemirror-commands');
  const {splitListItem,liftListItem,sinkListItem}=require('prosemirror-schema-list');
  const input=$('input'), rich=$('rich');
  require('field-focus')(document.documentElement);
  const assets=host.images;
  function attachmentId(){
    // Opaque review frames may not expose the secure-context randomUUID API.
    const bytes=crypto.getRandomValues(new Uint8Array(16));
    return 'attachment:'+Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  }
  const {writeCommand}=require('real/commands');
  const voiceText=require('speech/voice-text'),{isPlace:isFilePlace}=require('message/attached-file');
  const imagePattern=/!\[[^\]]*\]\((attachment:[a-f0-9-]+)\)/g;
  let attached=[],files=[],previous='',view,source,original,selection,oldSelection;
  const back=[],forward=[];
  const expanded=()=>document.body.classList.contains('editing');
  const active=()=>document.body.classList.contains('markdown');
  function multiline(){
    if(input.value.includes('\n'))return true;
    // In a narrow window the placeholder can take several lines, but it is no draft.
    if(!input.value)return false;
    if(!input.clientWidth)return active();
    return input.scrollHeight>parseFloat(getComputedStyle(input).lineHeight)+1;
  }
  function reconcile(){
    if(input.disabled||!input.clientWidth||$('composer').classList.contains('speaking'))return;
    if(!active())autoGrow(input);
    // Height follows the content; rich editing belongs to the draft.
    const keepRich=active()&&(view.state.doc.childCount>1||view.state.doc.firstChild.content.size>0);
    const wantsMarkdown=expanded()||multiline()||keepRich;
    if(wantsMarkdown&&!active())open();
    else if(!wantsMarkdown&&active())close();
  }
  let keepsFocus=false;
  function focus({reveal=false}={}){
    if(keepsFocus)return;
    if(!active())return input.focus({preventScroll:true});
    view.focus();
    if(reveal)view.dispatch(view.state.tr.scrollIntoView());
  }
  /*RESOURCES*/
  // A recording or a file of the user on the machine of the agent. The embeds draw it.
  function keptPlace(token){
    const address=token.attrGet('src'),isKept=token.content===voiceText.NAME?require('links/names').isFull(decodeURIComponent(address)):isFilePlace(decodeURIComponent(address));
    return isKept&&require('embeds/markup').placeOf('span',{embed:'file',path:decodeURIComponent(address),words:token.content,attached:token.content!==voiceText.NAME},esc);
  }
  // A growing answer draws its finished code blocks again with each word.
  const coloredBlocks=require('embeds/memory').createCache({most:2_000_000,weigh:(html,key)=>html.length+key.length});
  function codeColors(text,name){
    const key=name+'\n'+text;
    let html=coloredBlocks.get(key);
    if(html===undefined)coloredBlocks.set(key,html=blockHtml(text,name));
    return html;
  }
  function dress(md,options){
    md.enable('table');
    md.set({highlight:codeColors});
    md.renderer.rules.image=(tokens,i,options,env)=>env.image?.(tokens[i].attrGet('src'),tokens[i].content)||keptPlace(tokens[i])||assetView(tokens[i].attrGet('src')).outerHTML||esc(tokens[i].content||'[Image]');
    md.renderer.rules.link_open=(tokens,i)=>`<a href="${esc(tokens[i].attrGet('href'))}" target="_blank" rel="noopener noreferrer">`;
    require('copy-block').addTo(md,ICONS.copy,options);
    return md;
  }
  const md=dress(markdownEngine()),answers=dress(markdownEngine(true),{withQuotes:true});
  // Extensions draw their own blocks, only in the answers of the agent.
  const plainFence=answers.renderer.rules.fence;
  answers.renderer.rules.fence=(tokens,i,options,env,engine)=>{
    const html=plainFence(tokens,i,options,env,engine);
    return draftEditor.blocks?.markup(tokens[i],env.answer,html)??html;
  };
  const drawAnswer=require('embeds/markup')(answers);
  // A turn draws again with each word of the agent, and most of its texts are the same then.
  const drawnAnswers=require('embeds/memory').createCache({most:6_000_000,weigh:(html,text)=>html.length+text.length});
  let drawnTypes;
  function renderAnswer(text){
    const types=draftEditor.blocks?.types();
    if(types!==drawnTypes){drawnAnswers.clear();drawnTypes=types}
    let html=drawnAnswers.get(text);
    if(html===undefined){
      html=drawAnswer(text);
      // An attachment can load later.
      if(!text.includes('attachment:'))drawnAnswers.set(text,html);
    }
    return html;
  }
  // The blocks of a file know their lines, so that a link can go to one.
  md.core.ruler.push('lines',({tokens,env})=>{
    if(!env.image)return;
    for(const token of tokens)if(token.map&&token.type!=='inline')token.attrSet('data-line',token.map[0]+1);
  });
  // `image(address, words)` gives the markup of a picture, when the text comes from a file.
  function render(text,image){return md.render(text,{image})}
  function message(){
    const links=attached.map(src=>'![Attachment]('+src+')').join(' ');
    return writeCommand([links,markdown()].filter(Boolean).join('\n\n'),assets);
  }
  function markdown(){
    let value=input.value;
    for(const {src,at} of files.slice().reverse())value=value.slice(0,at)+`![Attachment](${src})`+value.slice(at);
    return value;
  }
  function extract(value){
    const refs=[];let removed=0;
    const text=value.replace(imagePattern,(match,src,index)=>{
      if(!assets.has(src))return match;
      refs.push({src,at:index-removed});removed+=match.length;return '';
    });
    return {text,refs};
  }
  const shelfStyles=document.createElement('style');
  shelfStyles.textContent=require('editor/attachment-styles');document.head.append(shelfStyles);
  const attachmentShelf=options=>require('editor/attachment-shelf')({assets,assetView,preview:preview.open,chevron,...options});
  const shelf=attachmentShelf({element:$('shelf'),remove(index){remember();attached.splice(index,1);draw();focus()}});
  const isPictureOrSpace=node=>node.type===schema.nodes.image||node.isText&&!node.text.trim();
  // Puts attachments into the first paragraph, where the agent gets them. Undo does not take them out, or they would be lost.
  function insertFirst(refs){
    if(!refs.length)return;
    const {image,paragraph}=schema.nodes,{doc,tr}=view.state,first=doc.firstChild;
    const nodes=refs.flatMap((src,i)=>[...(i?[schema.text(' ')]:[]),image.create({src,alt:'Attachment'})]);
    let hasOnlyPictures=first.type===paragraph&&first.childCount>0;
    first.forEach(node=>{hasOnlyPictures&&=isPictureOrSpace(node)});
    if(hasOnlyPictures)tr.insert(first.nodeSize-1,[schema.text(' '),...nodes]);
    else tr.insert(0,paragraph.create(null,nodes));
    view.dispatch(tr.setMeta('addToHistory',false));
  }
  // A draft of several lines has its attachments in the text. Only a skill or a prompt stays on the shelf: it is no part of the text.
  function emptyShelf(){
    const refs=attached.filter(src=>!isCommand(src));
    if(!refs.length)return;
    attached=attached.filter(isCommand);
    insertFirst(refs);draw();
  }
  function updateAttachment(){attachment=assets.get(attached[0]||files[0]?.src)?.name||''}
  function draw(){
    shelf.paint(attached);
    updateAttachment();
    previous=input.value;autoGrow(input);renderComposer();
  }
  function quotedDoc(doc){
    let found=false;
    doc.descendants(node=>{if(node.type===schema.nodes.reply_quote)found=true;return !found});
    return found?doc.toJSON():undefined;
  }
  function snapshot(){return {quoted:active()?quotedDoc(view.state.doc):undefined,attached:attached.slice(),rich:active(),text:input.value,refs:files.slice(),start:input.selectionStart,end:input.selectionEnd}}
  function remember(){back.push(snapshot());if(back.length>150)back.shift();forward.length=0}
  function restore(s){attached=s.attached||[];files=s.refs;input.value=s.text;input.setSelectionRange(s.start,s.end);draw();
    if(s.quoted){
      document.body.classList.add('markdown');
      setup(schema.nodeFromJSON(s.quoted));
      view.dispatch(view.state.tr.setSelection(TextSelection.atEnd(view.state.doc)));
      emptyShelf();
    }else if(s.rich&&!active())open();else reconcile();
    focus()}
  // The draft from another window, or null. The files that the user added here stay, and the focus stays where it is.
  function take(draft){
    const text=draft?.text??'',at=text.length;
    keepFocus(()=>{
      document.body.classList.remove('markdown');source=null;
      restore({rich:draft?.rich,quoted:draft?.quoted,text,start:at,end:at,attached,refs:files.map(file=>({...file,at:Math.min(file.at,at)}))});
    });
  }
  // The user did not start this change, so the focus stays where it is.
  function keepFocus(change){
    keepsFocus=!document.hasFocus()||![input,rich].some(each=>each.contains(document.activeElement));
    try{change()}finally{keepsFocus=false}
  }
  /** Puts Markdown below everything that the user wrote, in a paragraph of its own. Undo takes it out again. */
  function append(text){
    const isShown=!input.disabled&&input.clientWidth&&!$('composer').classList.contains('speaking');
    keepFocus(()=>{
      // The plain field forgets its steps when it grows into the editor.
      if((input.value.trim()||text.includes('\n'))&&!active()&&isShown)open();
      if(active())return appendBlocks(parse(text).content);
      remember();
      input.value+=(input.value.trim()?'\n\n':'')+text;
      changed();reconcile();
    });
  }
  function appendBlocks(blocks){
    const {doc,tr}=view.state,end=doc.content.size,{lastChild}=doc;
    const isEmptyLine=lastChild.type===schema.nodes.paragraph&&!lastChild.content.size;
    tr.replaceWith(isEmptyLine?end-lastChild.nodeSize:end,end,blocks);
    view.dispatch(tr.setSelection(TextSelection.atEnd(tr.doc)).scrollIntoView());
  }
  function clear(){const wasActive=active();document.body.classList.remove('markdown');attached=[];files=[];previous=input.value='';source=null;forward.length=back.length=0;draw();if(wasActive)focus()}
  function changed(){
    const now=input.value;
    if(previous!==now){
      let a=0,b=previous.length,c=now.length;
      while(a<b&&a<c&&previous[a]===now[a])a++;
      while(b>a&&c>a&&previous[b-1]===now[c-1]){b--;c--}
      files=files.map(({src,at})=>({src,at:at<=a?at:at>=b?at+c-b:c}));
    }
    draw();
  }
  input.addEventListener('beforeinput',remember);
  input.oninput=e=>{changed();if(!e.isComposing)reconcile()};
  input.addEventListener('compositionend',()=>queueMicrotask(reconcile));
  input.addEventListener('keydown',e=>{
    const chord=require('shortcuts').chord(e);
    const reversed=chord==='Ctrl+Shift+Z'||chord==='Ctrl+Y';
    if(!reversed&&chord!=='Ctrl+Z')return;
    const from=reversed?forward:back;
    e.preventDefault();if(!from.length)return;
    (reversed?back:forward).push(snapshot());restore(from.pop());
  });
  function attachImage(name,url){
    const src=attachmentId();
    host.saveAsset(src,{url,name,type:'image/png',size:Math.round(url.length*.75)});
    return '![Attachment]('+src+')';
  }
  // Puts a picture next to the message, or in the place of its older version. Returns its address.
  function swapImage(name,url,old){
    const src=attachImage(name,url).slice(14,-1),at=attached.indexOf(old);
    if(active()){
      const {doc,tr}=view.state;
      doc.descendants((node,pos)=>{if(node.type===schema.nodes.image&&node.attrs.src===old)tr.setNodeAttribute(pos,'src',src)});
      if(tr.docChanged)view.dispatch(tr.setMeta('addToHistory',false));
      else insertFirst([src]);
      return src;
    }
    remember();
    if(at<0)attached.push(src);
    else attached.splice(at,1,src);
    draw();
    return src;
  }
  function attachFile(file){
    const src=attachmentId();
    host.saveAsset(src,{file,name:file.name||file.type.split('/')[0]||'File',type:file.type,size:file.size});
    return src;
  }
  function insert(filesToAdd){
    const refs=Array.from(filesToAdd,attachFile);
    if(!refs.length)return;
    if(active()){
      const tr=view.state.tr;
      if(tr.selection.$from.parent.type===schema.nodes.code_block){
        const after=tr.selection.$from.after();
        tr.insert(after,schema.nodes.paragraph.create());
        tr.setSelection(TextSelection.create(tr.doc,after+1));
      }
      for(const src of refs)tr.replaceSelectionWith(schema.nodes.image.create({src,alt:'Attachment'}),false);
      view.dispatch(tr.scrollIntoView());view.focus();
    }else{
      remember();attached.push(...refs);draw();focus();
    }
  }
  /** Puts attachments that the page has already back into the draft. */
  function attach(refs){remember();attached.push(...refs.filter(src=>assets.has(src)));draw();if(active())emptyShelf()}
  function insertText(text){
    if(!active())return replacePlain(text);
    view.dispatch(view.state.tr.insertText(text).scrollIntoView());view.focus();
  }
  $('file').onchange=e=>{insert(e.target.files);e.target.value=''};
  /*FORMAT*/
  function inline(regex,mark,attrs){return new InputRule(regex,(state,m,start,end)=>{
    const text=m[1];return state.tr.insertText(text,start,end).addMark(start,start+text.length,mark.create(attrs?.(m))).removeStoredMark(mark);
  })}
  const n=schema.nodes,m=schema.marks;
  const rules=[inline(/~~([^~]+)~~$/,m.strike),textblockTypeInputRule(/^(#{1,6}) $/,n.heading,r=>({level:r[1].length})),
    textblockTypeInputRule(/^```([\w-]*) $/,n.code_block,r=>({params:r[1]})),
    wrappingInputRule(/^[-+*] $/,n.bullet_list),wrappingInputRule(/^> $/,n.blockquote),
    wrappingInputRule(/^(\d+)\. $/,n.ordered_list,r=>({order:+r[1]})),
    inline(/\*\*([^*]+)\*\*$/,m.strong),inline(/(?<!\*)\*([^*]+)\*$/,m.em),inline(/`([^`]+)`$/,m.code),
    inline(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/,m.link,r=>({href:r[2]}))];
  const {Escape:selectParent,...textKeys}=baseKeymap;
  const keys={Delete:replyQuote.remove(1),'Mod-z':undo,'Mod-y':redo,'Mod-Shift-z':redo,Backspace:chainCommands(replyQuote.remove(-1),undoInputRule),
    Tab:sinkListItem(n.list_item),'Shift-Tab':liftListItem(n.list_item)};
  const newline=chainCommands(splitListItem(n.list_item),baseKeymap.Enter);
  function parse(value){
    const doc=parser.parse(value);
    if(!value.endsWith('\n'))return doc;
    const blocks=[];doc.forEach(node=>blocks.push(node));
    if(!blocks.length)blocks.push(n.paragraph.create());
    blocks.push(n.paragraph.create());return n.doc.create(null,blocks);
  }
  function pasteText(text){
    if(!text)return;
    view.dispatch(view.state.tr.replaceSelection(Slice.maxOpen(parse(text).content)).scrollIntoView());
    view.focus();
  }
  function selectAll(){view.focus();view.dispatch(view.state.tr.setSelection(new (require('prosemirror-state').AllSelection)(view.state.doc)))}
  function sync(){
    const doc=view.state.doc;
    const trailing=doc.childCount>1&&!doc.lastChild.content.size?'\n':'';
    const value=serializer.serialize(doc)+trailing,draft=extract(value);
    input.value=draft.text;files=draft.refs;updateAttachment();renderComposer();
    if(!view.composing)reconcile();
  }
  function setup(doc){
    const state=EditorState.create({doc,plugins:[history(),inputRules({rules}),keymap(keys),keymap(textKeys)]});
    if(view){view.updateState(state);return}
    view=new EditorView(rich,{state,attributes:{role:'textbox','aria-label':'Markdown message','aria-multiline':'true'},
      nodeViews:{image:(node,view,getPos)=>{
        const {src}=node.attrs;let dom=assetView(src);
        if(assets.has(src))return require('editor/inline-file')({content:dom,name:assets.get(src).name||'Attachment',view,getPos,focus});
        if(dom.nodeType===3){const span=document.createElement('span');span.append(dom);dom=span}return {dom,stopEvent:e=>!!e.target.closest?.('audio,video,a'),ignoreMutation:()=>true}}},
      dispatchTransaction(tr){this.updateState(this.state.apply(tr));if(tr.docChanged)sync()},
      handleKeyDown(v,e){
        if(e.key==='Escape'&&!e.isComposing&&!Pop.isOpen()){
          if(!expanded())return false;
          e.preventDefault();setDraftLayout("bottom");return true;
        }
        const id=require('shortcuts').command(e);
        if(id==='newline')return newline(v.state,v.dispatch,v);
        if(id!=='send'&&id!=='follow')return false;
        e.preventDefault();home?begin():submit(id==='follow');return true;
      },
      handlePaste(v,e){
        const text=e.clipboardData?.getData('text/plain');if(!text||v.state.selection.$from.parent.type===n.code_block)return false;
        pasteText(text);return true;
      },handleDrop(v,e){if(!e.dataTransfer.files.length)return false;insert(e.dataTransfer.files);return true}
    });
  }
  function position(text,offset){
    if(!offset)return 1;
    const prefix=parse(text.slice(0,offset));return Math.min(view.state.doc.content.size-1,prefix.content.size-1);
  }
  function open(){
    const value=markdown();original=snapshot();
    document.body.classList.add('markdown');
    const reuse=view&&value===source;
    if(!reuse)setup(parse(value));
    if(!reuse||!selection||selection[0]!==input.selectionStart||selection[1]!==input.selectionEnd){
      const map=offset=>position(value,offset+files.filter(f=>f.at<=offset).reduce((sum,f)=>sum+`![Attachment](${f.src})`.length,0));
      const doc=view.state.doc;
      view.dispatch(view.state.tr.setSelection(TextSelection.between(doc.resolve(map(input.selectionStart)),doc.resolve(map(input.selectionEnd)))));
    }
    emptyShelf();
    oldSelection=view.state.selection;focus({reveal:true});
  }
  function close(){
    const last=back.length;
    document.body.classList.remove('markdown');
    const s=view.state.selection;
    const offset=pos=>pos===view.state.doc.content.size-1?input.value.length:extract(serializer.serialize(view.state.doc.cut(0,pos))).text.length;
    selection=s.eq(oldSelection)&&input.value===original.text?[original.start,original.end]:[offset(s.from),offset(s.to)];
    source=markdown();
    if(!input.value&&!files.length&&undo(view.state)){
      const before=view.state.apply.bind(view.state);
      undo(view.state,tr=>{
        const prior=before(tr);
        const value=extract(serializer.serialize(prior.doc));
        back.push({...value,quoted:quotedDoc(prior.doc),attached:attached.slice(),rich:true,start:value.text.length,end:value.text.length});
      });
      forward.length=0;
    }
    if(last===back.length&&(original.text!==input.value||JSON.stringify(files)!==JSON.stringify(original.refs))){back.push(original);forward.length=0}
    draw();input.setSelectionRange(...selection);focus();
  }
  const quote=replyQuote.create({schema,serializer,input,active,open,getView:()=>view});
  return {...quote,preview,attachImage,swapImage,attachFile,attachmentId,attachmentShelf,addMenu,reconcile,active,focus,markdown:message,render,renderAnswer,blocks:null,snapshot,restore,take,clear,changed,expanded,pasteText,insertText,append,insertFiles:insert,attach,selectAll};
})();

// Change the layout around the same editor so selection, undo and files survive.
const narrowDraft=matchMedia('(max-width:680px)');
function setDraftLayout(layout){
  if(panels){
    if(layout==='side')return panels.openDraft();
    panels.releaseDraft();
  }
  applyDraftLayout(layout);
}
function applyDraftLayout(layout,focus=true){
  const side=layout==='side',full=layout==='full';
  if(!panels&&side&&!$('main').classList.contains('noact'))toggleAct();
  document.body.classList.toggle('editing',side||full);
  document.body.classList.toggle('side-edit',side);
  renderDraftControls(side,full);
  draftEditor.reconcile();
  if(focus)draftEditor.focus({reveal:true});
  followColumns();
}
function renderDraftControls(side,full){
  function control(id,active,label,icon){
    const button=$(id);
    button.title=label;
    button.setAttribute('aria-label',label);
    button.setAttribute('aria-expanded',String(active));
    button.innerHTML=textIcon(icon);
  }
  control('expandDraft',full,full?'Collapse editor (Esc)':'Expand editor',full?'collapse':'expand');
  control('sideDraft',side,side?'Move editor to bottom (Esc)':'Expand editor to the right',side?'bottom':'side');
}
renderDraftControls(false,false);
for(const [id,layout] of [['expandDraft','full'],['sideDraft','side']]){
  const button=$(id);
  button.onmousedown=e=>e.preventDefault();
  button.onclick=()=>setDraftLayout(button.getAttribute('aria-expanded')==='true'?'bottom':layout);
}
narrowDraft.onchange=()=>{
  if(!panels&&narrowDraft.matches&&document.body.matches('.side-edit'))setDraftLayout('bottom');
};
new ResizeObserver(()=>draftEditor.reconcile()).observe($('composer'));
