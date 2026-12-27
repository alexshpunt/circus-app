  const {setBlockType,wrapIn,lift}=require('prosemirror-commands');
  const {wrapInList}=require('prosemirror-schema-list');
  const labels={strong:'Bold',em:'Italic',strike:'Strikethrough',code:'Inline code',link:'Link',paragraph:'Text',h1:'Heading 1',h2:'Heading 2',h3:'Heading 3',bullet_list:'Bullet list',ordered_list:'Numbered list',blockquote:'Quote',code_block:'Code block',clear:'Clear formatting',more:'More',undo:'Undo',redo:'Redo',cut:'Cut',copy:'Copy',paste:'Paste',remove:'Delete',all:'Select all',formats:'Formatting'};
  const shortcuts={strong:'Ctrl+B',em:'Ctrl+I',strike:'Ctrl+Shift+X',code:'Ctrl+Shift+M',link:'Ctrl+K',clear:'Ctrl+\\',undo:'Ctrl+Z',redo:'Ctrl+Y',cut:'Ctrl+X',copy:'Ctrl+C',paste:'Ctrl+V',all:'Ctrl+A'};
  const glyph={strong:'<b>B</b>',em:'<i>I</i>',strike:'<s>S</s>',code:'&lt;/&gt;',more:'•••',link:'<svg viewBox="0 0 24 24"><path d="M10 14l4-4M7 12l-2 2a4 4 0 1 0 5 6l4-4m3-4 2-2a4 4 0 1 0-5-6l-4 4"/></svg>'};
  const wraps={strong:'**',em:'*',strike:'~~',code:'`'};
  const blocks={h1:'# ',h2:'## ',h3:'### ',blockquote:'> ',bullet_list:'- ',ordered_list:'1. '};
  const selected=()=>active()?view.state.doc.textBetween(view.state.selection.from,view.state.selection.to,'\n'):input.value.slice(input.selectionStart,input.selectionEnd);
  function marked(id){
    if(!active()||!m[id])return false;
    const {from,to,$from,empty}=view.state.selection;
    return empty?!!m[id].isInSet(view.state.storedMarks||$from.marks()):view.state.doc.rangeHasMark(from,to,m[id]);
  }
  function format(id){
    if(!active()){
      const a=input.selectionStart,b=input.selectionEnd,part=selected(),tag=wraps[id];
      if(tag){
        const remove=a>=tag.length&&input.value.slice(a-tag.length,a)===tag&&input.value.slice(b,b+tag.length)===tag;
        if(remove)input.setSelectionRange(a-tag.length,b+tag.length);
        replacePlain(remove?part:tag+part+tag);
        const start=a+(remove?-1:1)*tag.length;
        if(!active())input.setSelectionRange(start,start+part.length);
      }else{
        const text=input.value.replace(/^(#{1,6}|>|[-+*]|\d+\.) /,'');input.select();
        replacePlain(id==='code_block'?'```\n'+text+'\n```':id==='clear'?parse(text).textContent:(blocks[id]||'')+text);
      }
      return;
    }
    const run=command=>command(view.state,view.dispatch,view);
    const {from,to,$from}=view.state.selection;
    if(m[id])run(toggleMark(m[id]));
    else if(id==='clear'){
      view.dispatch(view.state.tr.removeMark(from,to).setStoredMarks([]));run(setBlockType(n.paragraph));
      while(view.state.selection.$from.depth>1&&run(lift)){}
    }else if(id==='blockquote'||id.endsWith('_list')){
      const inside=Array.from({length:$from.depth},(_,i)=>$from.node(i+1).type).includes(n[id]);
      if(inside)run(id==='blockquote'?lift:liftListItem(n.list_item));
      else run(id==='blockquote'?wrapIn(n.blockquote):wrapInList(n[id]));
    }else if(id[0]==='h')run(setBlockType(n.heading,{level:+id[1]}));
    else run(setBlockType(n[id]));
    focus();
  }
  const panel=document.createElement('div'),sub=document.createElement('div');
  for(const el of [panel,sub]){
    el.hidden=true;el.className='format-menu';document.body.append(el);
    el.onmousedown=e=>{if(!e.target.closest('input'))e.preventDefault()};
    el.onclick=e=>{const b=e.target.closest('button[data-id]');if(b&&!b.disabled)act(b.dataset.id,b)};
  }
  function hide(){panel.hidden=sub.hidden=true}
  function place(el,x,y){
    el.hidden=false;el.style.left=Math.max(6,Math.min(x,innerWidth-el.offsetWidth-6))+'px';
    el.style.top=Math.max(6,Math.min(y,innerHeight-el.offsetHeight-6))+'px';
  }
  function rows(ids,bar=false){return ids.split(' ').map(id=>{
    if(id==='|')return '<hr>';
    const key=shortcuts[id],off=['cut','copy','remove'].includes(id)&&!selected()||id==='undo'&&!(active()?undo(view.state):back.length)||id==='redo'&&!(active()?redo(view.state):forward.length);
    return `<button type="button" data-id="${id}" ${off?'disabled':''} ${marked(id)?'class="chosen"':''} aria-label="${labels[id]}" title="${labels[id]}${key?' · '+key:''}">${bar?glyph[id]:`<span>${labels[id]}</span><kbd>${id==='formats'?chevron('right'):key||''}</kbd>`}</button>`;
  }).join('')}
  const formats='strong em strike code link | paragraph h1 h2 h3 | bullet_list ordered_list blockquote code_block | clear';
  function menu(x,y){
    hide();panel.className='format-menu';panel.innerHTML=rows('undo redo | cut copy paste remove | formats | all');panel.hidden=false;require('at-pointer')(panel,{x,y});
    panel.querySelectorAll('button').forEach(b=>b.onmouseenter=()=>{if(b.dataset.id==='formats')submenu(b);else sub.hidden=true});
  }
  function submenu(button){
    const r=button.getBoundingClientRect();sub.innerHTML=rows(formats);place(sub,r.right,r.top-5);
    if(r.right+sub.offsetWidth>innerWidth-6)place(sub,r.left-sub.offsetWidth,r.top-5);
  }
  function selectionBox(){
    if(active()&&view.hasFocus()&&getSelection().rangeCount)return getSelection().getRangeAt(0).getBoundingClientRect();
    const b=input.getBoundingClientRect();return {left:b.left,top:b.top,bottom:b.bottom,width:Math.min(b.width,210)};
  }
  function bubble(){
    if(!selected()||!active()||!view.hasFocus()||view.state.selection.empty)return;
    const r=selectionBox();if(!r.width)return;
    hide();panel.className='format-menu format-bar';panel.innerHTML=rows('strong em strike code | link more',true);
    place(panel,0,0);const y=r.top-panel.offsetHeight-7;
    place(panel,r.left+(r.width-panel.offsetWidth)/2,y<6?r.bottom+7:y);
  }
  function linkDialog(){
    const box=selectionBox(),value=active()?m.link.isInSet(view.state.selection.$from.marks())?.attrs.href:'';
    hide();panel.className='format-menu format-link';
    panel.innerHTML='<form><input type="text" placeholder="Paste or type a URL" aria-label="URL" required><button class="mainbtn">Apply</button></form><small hidden>Use an HTTP, HTTPS or mailto link.</small>';
    const field=panel.querySelector('input');field.value=value|| (safeUrl(selected())?selected():'');
    panel.querySelector('form').onsubmit=e=>{e.preventDefault();const url=field.value.trim();if(!safeUrl(url)){panel.querySelector('small').hidden=false;field.focus();return}hide();addLink(url)};
    place(panel,box.left,box.top>70?box.top-61:box.bottom+5);field.focus();field.select();
  }
  async function act(id,b){
    if(id==='formats'){submenu(b);return}
    if(id==='more'){const r=b.getBoundingClientRect();panel.className='format-menu';panel.innerHTML=rows(formats);place(panel,r.left-110,r.top);return}
    if(id==='link'){linkDialog();return}
    hide();focus();
    if(id==='undo'||id==='redo'){
      if(active())(id==='undo'?undo:redo)(view.state,view.dispatch);
      else input.dispatchEvent(new KeyboardEvent('keydown',{key:id==='undo'?'z':'y',ctrlKey:true}));
    }else if(id==='all'){if(active())selectAll();else input.select()}
    else if(['cut','copy','remove'].includes(id)){
      if(id!=='remove'){const text=selected();host.clip=text;navigator.clipboard.writeText(text).catch(()=>toast('Copied to prototype clipboard'))}
      if(id!=='copy'){if(active())view.dispatch(view.state.tr.deleteSelection());else replacePlain('')}
    }else if(id==='paste'){
      try{
        const items=await navigator.clipboard.read();
        for(const item of items){const image=item.types.find(t=>t.startsWith('image/'));if(image){insert([await item.getType(image)]);return}}
        const text=await navigator.clipboard.readText();if(safeUrl(text))addLink(text);else if(active())pasteText(text);else replacePlain(text);
      }catch{toast('Press Ctrl+V to paste from the clipboard')}
    }else format(id);
  }
  for(const target of [input,rich])target.addEventListener('contextmenu',e=>{
    if(input.disabled||e.target.closest('video,audio'))return;
    e.preventDefault();menu(e.clientX,e.clientY);
  });
  window.addEventListener('blur',hide);
  rich.addEventListener('pointerup',e=>{if(e.button===0)requestAnimationFrame(bubble)});
  rich.addEventListener('keyup',e=>{if(e.shiftKey&&e.key.startsWith('Arrow'))bubble()});
  rich.addEventListener('scroll',hide);window.addEventListener('resize',hide);
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.format-menu'))hide()},true);
  document.addEventListener('keydown',e=>{
    if(!panel.hidden&&e.key==='Escape'){hide();focus();e.preventDefault();e.stopImmediatePropagation();return}
    if(e.target.closest('.format-link')){e.stopImmediatePropagation();return}
    if(!e.target.closest('#input,#rich,.format-menu')||e.isComposing)return;
    if(!panel.hidden&&panel.classList.contains('format-bar')&&!e.target.closest('.format-menu')&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter'].includes(e.key)){hide();return}
    if(!panel.hidden&&['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Enter'].includes(e.key)){
      const list=[...(sub.hidden?panel:sub).querySelectorAll('button:not(:disabled)')],index=list.indexOf(document.activeElement);
      if(e.key==='ArrowRight'&&document.activeElement.dataset.id==='formats'){submenu(document.activeElement);sub.querySelector('button').focus()}
      else if(e.key==='ArrowLeft'&&!sub.hidden){sub.hidden=true;panel.querySelector('[data-id=formats]').focus()}
      else if(e.key==='Enter'&&index>=0)list[index].click();
      else if(e.key==='ArrowDown'||e.key==='ArrowUp')list[(index<0?0:(index+(e.key==='ArrowUp'?-1:1)+list.length)%list.length)].focus();
      else {hide();return}
      e.preventDefault();e.stopImmediatePropagation();return;
    }
    if(!e.shiftKey||!e.key.startsWith('Arrow'))hide();
    if(!(e.ctrlKey||e.metaKey)||e.altKey)return;
    const id=(e.shiftKey?{KeyM:'code',KeyX:'strike'}:{KeyB:'strong',KeyI:'em',KeyK:'link',Backslash:'clear'})[e.code];
    if(id){e.preventDefault();e.stopImmediatePropagation();act(id)}
  },true);
