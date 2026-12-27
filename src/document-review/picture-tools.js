// The bar over a picture: what a drag draws, Undo and Redo, then how the line looks.
const pictureShapes={pen:['Draw by hand','P'],arrow:['Arrow, start where it points','A'],box:['Box','R'],oval:['Oval','O']};
function pictureToolbar(run){
  const bar=document.createElement('div'),steps=document.createElement('div');
  bar.className='review-bar picture-bar';steps.className='picture-steps button-plate';
  const title=name=>name[0].toUpperCase()+name.slice(1);
  const radios=(label,items,look='')=>`<div class="${look}" role="radiogroup" aria-label="${label}">${items.join('')}</div>`;
  const radio=(kind,name,label,content)=>`<button role="radio" data-${kind}="${name}" title="${label}" aria-label="${label}">${content}</button>`;
  const sample='<svg class="sample" viewBox="0 0 26 10" aria-hidden="true"><path d="M3 5h20"/></svg>';
  // The button shows all lines with the current one in color. So the two buttons never look the same.
  const stack=names=>'<svg class="stack" viewBox="0 0 22 16" aria-hidden="true">'+names.map((name,i)=>`<path data-line="${name}" d="M3 ${2.5+i*5.2}h16"/>`).join('')+'</svg>';
  // The colors in view, then the rainbow for any other one: the same picker as in the settings of a chat.
  const custom=`<div class="line-choice custom">
      <button data-choice="ink" aria-haspopup="true" aria-expanded="false" title="Custom color" aria-label="Custom color"><i></i></button>
      <div class="line-menu" hidden></div>
    </div>`;
  const choice=(kind,label,names)=>`<div class="line-choice">
      <button data-choice="${kind}" aria-haspopup="true" aria-expanded="false" title="${label}" aria-label="${label}">${stack(names)}</button>
      <div class="line-menu" hidden>${radios(label,names.map(name=>radio(kind,name,title(name),sample+title(name))))}</div>
    </div>`;
  bar.innerHTML=radios('Tool',Object.entries(pictureShapes).map(([name,[label,key]])=>radio('tool',name,`${label} (${key})`,textIcon('draw-'+name))),'button-plate')+
    `<div class="line-row"><div class="line-look button-plate" role="group" aria-label="Line">
      ${radios('Color',Object.entries(inks).map(([name,color])=>radio('ink',name,title(name),`<i style="--ink:${color}"></i>`)))}
      ${custom}
      ${choice('width','Thickness',Object.keys(lineWidths))}
      ${choice('dash','Line style',Object.keys(lineDashes))}
    </div></div>`;
  steps.innerHTML=`<button data-step="undo" title="Undo (Ctrl+Z)" aria-label="Undo">${textIcon('undo')}</button>
    <button data-step="redo" title="Redo (Ctrl+Y)" aria-label="Redo">${textIcon('redo')}</button>`;
  const lines=bar.querySelector('.line-row'),choices=[...bar.querySelectorAll('[data-choice]')],other=bar.querySelector('.custom>button');
  // All changes while the picker is open are one step for Undo.
  let opened=0;
  const picker=require('color-picker')(other.nextElementSibling,ink=>run.line({ink},opened));
  const isOpen=button=>button.getAttribute('aria-expanded')==='true';
  function toggle(button,open){button.nextElementSibling.hidden=!open;button.setAttribute('aria-expanded',String(open))}
  function shut(except){for(const button of choices)if(button!==except)toggle(button,false)}
  bar.onclick=e=>{
    const button=e.target.closest('button');
    if(!button)return;
    const {tool,ink,width,dash,choice}=button.dataset;
    if(choice){opened++;return toggle(button,!isOpen(button))}
    if(tool)run.tool(tool);
    if(ink)run.line({ink});
    if(!width&&!dash)return;
    run.line(width?{width}:{dash});
    shut();button.closest('.line-choice').firstElementChild.focus();
  };
  steps.onclick=e=>{const step=e.target.closest('button')?.dataset.step;if(step)run.step(step)};
  bar.onkeydown=e=>{
    const open=choices.find(isOpen);
    if(e.key!=='Escape'||!open)return;
    e.preventDefault();e.stopPropagation();toggle(open,false);open.focus();
  };
  document.addEventListener('pointerdown',e=>shut(e.target.closest('.line-choice')?.firstElementChild),true);
  return {
    bar,steps,lines,
    show(tools,history=tools,line=tools){bar.hidden=!tools;steps.hidden=!history;lines.hidden=!line;shut()},
    history(undo,redo){
      steps.querySelector('[data-step=undo]').disabled=!undo;
      steps.querySelector('[data-step=redo]').disabled=!redo;
    },
    // `now` has the tool and the look of the selected drawing or of the next one.
    update(now,{undo,redo}){
      for(const kind of ['tool','ink','width','dash'])for(const button of bar.querySelectorAll(`[data-${kind}]`))
        button.setAttribute('aria-checked',String(button.dataset[kind]===now[kind]));
      bar.style.setProperty('--ink-now',inkColor(now.ink));
      other.classList.toggle('now',!inks[now.ink]);other.setAttribute('aria-pressed',String(!inks[now.ink]));
      picker.set(inkColor(now.ink));
      for(const button of choices)for(const path of button.querySelectorAll('path[data-line]'))
        path.classList.toggle('now',path.dataset.line===now[button.dataset.choice]);
      steps.querySelector('[data-step=undo]').disabled=!undo;
      steps.querySelector('[data-step=redo]').disabled=!redo;
    }
  };
}
