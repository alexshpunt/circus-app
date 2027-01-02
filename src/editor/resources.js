  const {isPhone}=require('phone/index');
  const fileSight=require('editor/file-sight');
  const fileTile=require('editor/file-tile')({textIcon,esc,open:tile=>preview.open(tile),render,steps:{editDiff,codeRow,esc}});
  function assetView(src,compact=false){
    const item=assets.get(src);
    if(!item){
      const fallback=document.createElement('span');fallback.textContent='Image';
      if(safeUrl(src)){const a=document.createElement('a');a.href=src;a.rel='noopener noreferrer';a.target='_blank';a.textContent=src;return a}
      return fallback;
    }
    if(item.file&&!item.url)item.url=host.objectURL(item.file);
    const {url,name,type,size}=item;
    if(item.kind){
      const token=document.createElement('span');token.className='resource';token.contentEditable='false';
      token.title=item.desc;
      token.innerHTML=`<span class="filename">${textIcon(item.kind==='prompt'?'prompt':'skill')}<span>${esc(name)}</span><small>${{skill:'Skill',prompt:'Prompt',command:'Command'}[item.kind]}</small></span>`;
      return token;
    }
    const kind=fileSight.kindOf(item);
    if(kind==='picture'){
      const img=document.createElement('img');img.src=url;img.alt=name;return img;
    }
    if(compact)return fileTile(item,kind);
    const media={film:'video',sound:'audio'}[kind];
    const card=document.createElement('span');card.className='resource';card.contentEditable='false';
    if(media){
      const player=document.createElement(media);player.controls=true;player.preload='metadata';player.src=url;player.setAttribute('aria-label',name);card.append(player);
    }
    const label=document.createElement('a');label.className='filename';label.title=name;
    label.href=url;label.download=name;
    label.innerHTML=require('message/file-label')({name,media,size,esc});
    card.append(label);return card;
  }
  /** A file in the text of the draft. The low field shows it as the shelf does, and the expanded one shows its player. */
  function draftView(src){
    const large=assetView(src),item=assets.get(src);
    if(!item||item.kind||large.localName==='img')return large;
    const view=document.createElement('span'),small=document.createElement('span');
    view.className='draft-file';small.className='small-file';small.append(assetView(src,true));view.append(small);
    if(large.querySelector('video,audio')){large.classList.add('large-file');view.append(large)}
    return view;
  }
  function safeUrl(text){
    if(!text||/\s/.test(text)||! /^(https?:\/\/|mailto:)/i.test(text))return false;
    try{return !!new URL(text)}catch{return false}
  }
  function addLink(url){
    if(!safeUrl(url))return;
    if(!active()){
      const s=input.selectionStart,e=input.selectionEnd;
      if(s===e)return replacePlain(url);
      return replacePlain(`[${input.value.slice(s,e).replace(/([\[\]])/g,'\\$1')}](${url.replaceAll(')','%29')})`);
    }
    const {from,to,empty}=view.state.selection;
    const tr=view.state.tr;
    if(empty)tr.insertText(url,from);
    view.dispatch(tr.addMark(from,empty?from+url.length:to,schema.marks.link.create({href:url})).removeStoredMark(schema.marks.link).scrollIntoView());focus();
  }
  function replacePlain(text){
    remember();input.setRangeText(text,input.selectionStart,input.selectionEnd,'end');changed();reconcile();focus();
  }
  function receive(data){
    if(data.files.length){insert(data.files);return true}
    const text=data.getData('text/plain')||data.getData('text/uri-list').split('\n')[0];
    if(safeUrl(text)&&!(active()&&view.state.selection.$from.parent.type===schema.nodes.code_block)){
      addLink(text);return true;
    }
    return false;
  }
  const composer=$('composer');
  composer.addEventListener('paste',e=>{
    if(!e.clipboardData||connecting||disconnected||speechMode)return;
    if(receive(e.clipboardData)){e.preventDefault();e.stopPropagation()}
  },true);
  const lead=kind=>'<span class="attach-icon">'+composerIcon(kind==='command'?'skill':kind)+'</span>';
  function picker(items,onPick,filter=false,placeholder='',back=null){
    const anchor=$('attach');
    Pop.open({anchor,items,onPick,filter,placeholder,back,width:filter?326:184});
    anchor.setAttribute('aria-expanded','true');
    const el=Pop.el;
    el.onpointermove=e=>{
      const row=e.target.closest('.pop-row:not(.off)');
      if(!row||Pop.anchor!==anchor)return;
      el.querySelector('.sel')?.classList.remove('sel');row.classList.add('sel');Pop.sel=+row.dataset.n;
    };
  }
  const isCommand=src=>!!assets.get(src)?.kind;
  function addMenu(current=''){
    if(Pop.isOpen()&&Pop.anchor===$('attach')){Pop.close();return}
    const groups=real?real.commands():sampleCommands;
    const rows=[{kind:'file',name:'File'},...groups].map(group=>({...group,current:group.name===current,lead:lead(group.kind)}));
    // A phone has no room for the buttons of the extensions next to the field.
    if(isPhone)for(const button of $('messageTools').querySelectorAll('button'))rows.push({kind:'tool',name:button.title,lead:'<span class="attach-icon">'+button.innerHTML+'</span>',button});
    picker(rows,({kind,name,search,entries,button})=>{
      if(button){button.click();return}
      if(kind==='file'){$('file').click();return}
      const chosen=assets.get(attached.find(isCommand));
      const items=entries.map(entry=>({...entry,lead:lead(kind),off:chosen?.kind===kind&&chosen.name===entry.name}));
      picker(items,({name,desc,invoke})=>{
        const src=attachmentId();
        host.saveAsset(src,{kind,name,desc,invoke});
        // An agent takes one command with a message.
        remember();attached=[...attached.filter(src=>!isCommand(src)),src];draw();focus();
      },true,search,()=>{Pop.close(true);addMenu(name)});
    });
  }
  const dropHint=document.createElement('div');dropHint.id='dropHint';dropHint.hidden=true;
  const dropText=document.createElement('span');dropHint.append(dropText);document.body.append(dropHint);
  const inlineDrop=e=>active()&&rich.contains(e.target);
  const blocked=()=>connecting||disconnected||speechMode||document.querySelector('dialog[open]');
  // A comment and an answer take their own files.
  const hasOwnField=e=>e.target.closest?.('.feedback-popup,.draft-shell:has(>.answer-field)');
  function drag(e){
    if(!e.dataTransfer.types.includes('Files'))return;
    if(hasOwnField(e)){dropHint.hidden=true;return}
    e.preventDefault();e.stopPropagation();
    if(blocked()){e.dataTransfer.dropEffect='none';return}
    e.dataTransfer.dropEffect='copy';
    const inline=inlineDrop(e);
    dropHint.classList.toggle('inline',inline);
    const label=inline?'Drop to insert here':'Drop files to attach';
    if(dropText.textContent!==label)dropText.textContent=label;
    dropHint.hidden=false;
  }
  document.addEventListener('dragenter',drag,true);
  document.addEventListener('dragover',drag,true);
  document.addEventListener('dragleave',e=>{if(!e.relatedTarget)dropHint.hidden=true},true);
  window.addEventListener('blur',()=>dropHint.hidden=true);
  document.addEventListener('dragend',()=>dropHint.hidden=true,true);
  document.addEventListener('drop',e=>{
    dropHint.hidden=true;
    if(!e.dataTransfer.types.includes('Files')||hasOwnField(e))return;
    e.preventDefault();e.stopPropagation();
    if(blocked()||!e.dataTransfer.files.length)return;
    const inline=inlineDrop(e);
    Pop.close();hide();
    if(inline){
      const hit=view.posAtCoords({left:e.clientX,top:e.clientY});
      if(hit)view.dispatch(view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(hit.pos))));
    }
    insert(e.dataTransfer.files);
  },true);

  const preview=require('editor/image-viewer')({opening:()=>hide()});
  document.addEventListener('click',e=>{
    if(e.target.matches('#rich img[src],.bubble img[src],.step-pictures img[src],.reply-embed:not(.ask-row *,[data-frame=none]) img[src]:not(.review-stage *,.site-picture)')){e.preventDefault();e.stopPropagation();preview.open(e.target)}
  },true);
