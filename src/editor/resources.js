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
      token.innerHTML=`<span class="filename">${textIcon(item.kind)}<span>${esc(name)}</span><small>${item.kind==='skill'?'Skill':'Prompt'}</small></span>`;
      return token;
    }
    if(/^image\/(png|jpeg|gif|webp|avif|bmp)$/i.test(type)){
      const img=document.createElement('img');img.src=url;img.alt=name;return img;
    }
    const media=/^(video|audio)\//.exec(type)?.[1];
    const card=document.createElement('span');card.className='resource';card.contentEditable='false';
    if(media&&!compact){
      const player=document.createElement(media);player.controls=true;player.preload='metadata';player.src=url;player.setAttribute('aria-label',name);card.append(player);
    }
    const label=document.createElement(compact?'span':'a');label.className='filename';label.title=name;
    if(!compact){label.href=url;label.download=name}
    const icon=media==='video'?'M3 5h12v14H3z M15 10l6-4v12l-6-4':media==='audio'?'M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3h3m11 1a3 3 0 1 1-3-3h3':'M5 2h9l5 5v15H5z M14 2v6h5 M9 13h6m-6 4h4';
    const units=size<1024?`${size} B`:size<1048576?`${Math.ceil(size/1024)} KB`:`${(size/1048576).toFixed(1)} MB`;
    label.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg><span>${esc(name)}</span><small>${units}</small>`;
    card.append(label);return card;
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
  const catalog={
    skill:[
      ['Design interfaces','Check layout, typography and interaction states.'],
      ['Fix a bug','Reproduce the problem and verify the fix.'],
      ['Write tests','Cover the expected behavior and edge cases.'],
      ['Self-review','Review the changes before delivery.']
    ],
    prompt:[
      ['Review changes','Look for regressions and missing tests. Report findings by severity.'],
      ['Explain this code','Explain the main flow and show a small example.'],
      ['Plan implementation','Break the work into steps and identify the risks.'],
      ['Summarize session','List decisions, open questions and next steps.']
    ]
  };
  const lead=kind=>'<span class="attach-icon">'+composerIcon(kind)+'</span>';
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
  function addMenu(current=''){
    if(Pop.isOpen()&&Pop.anchor===$('attach')){Pop.close();return}
    picker(['File','Skill','Prompt'].map(name=>({name,kind:name.toLowerCase(),current:name===current,lead:lead(name.toLowerCase())})),item=>{
      const kind=item.kind;
      if(kind==='file'){$('file').click();return}
      const items=catalog[kind].map(([name,desc])=>({name,desc,lead:lead(kind),off:attached.some(src=>assets.get(src).kind===kind&&assets.get(src).name===name)}));
      picker(items,choice=>{
        const src=attachmentId();
        host.saveAsset(src,{kind,name:choice.name,desc:choice.desc});
        remember();attached.push(src);draw();focus();
      },true,'Search '+kind+'s…',()=>{Pop.close(true);addMenu(item.name)});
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
    insert(e.dataTransfer.files,inline);
  },true);

  const preview=require('editor/image-viewer')({opening:()=>hide()});
  document.addEventListener('click',e=>{
    if(e.target.matches('#rich img[src],.bubble img[src]')){e.preventDefault();e.stopPropagation();preview.open(e.target)}
  },true);
