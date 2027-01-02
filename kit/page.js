// Every block gets its own shadow root with the product stylesheet. The product CSS relies on
// ids such as #main and #chat, so each block can repeat them.
const product=productCode({});
const {ICONS,ico,esc,Pop,composerIcon,textIcon,chevron,sidebar}=product;

// Repeat the rules for :hover, :focus and :active as classes, so that a block can show a state
// without the pointer. The look still comes from the product rule.
function withStates(css){
  const sheet=new CSSStyleSheet();
  sheet.replaceSync(css);
  const forced=selector=>selector.replace(/:hover/g,'.is-hover').replace(/:focus-visible|:focus(?!-)/g,'.is-focus').replace(/:active/g,'.is-active');
  (function walk(rules){
    for(const rule of rules){
      if(rule.selectorText){
        const own=rule.selectorText.replace(/(?<![\w-])body(?![\w-])/g,'.app');
        const states=forced(own);
        const text=states===own?own:own+','+states;
        if(text!==rule.selectorText)rule.selectorText=text;
      }
      if(rule.cssRules)walk(rule.cssRules);
    }
  })(sheet.cssRules);
  return sheet;
}
const sharedCss=appCss+require('speech/row-styles')+require('chevron').css+product.stepSigns.css+require('breadcrumbs').css+require('icon-button').css+require('tabs/look').css+require('number-field').css+require('copy-block').css+require('editor/attachment-styles')+require('call-row/styles')+require('chat-settings/styles')+require('row-menu').css+require('window-pages/styles')+require('settings/styles')+require('color-picker/styles')+require('agents/styles')+require('changes/styles')+require('files/tree-styles')+require('files/styles')+require('tasks/styles')+require('embeds/styles')+require('panels/new-tab').styles+require('suggestions').css+require('field-row').css+require('panels/content-split').styles+browserCss+annotationsCss;
const baseCss=`
  :host {display:block;font:13.2px/18.7px "Segoe UI",system-ui,sans-serif;color:var(--text)}
  .kit-row {display:flex;flex-wrap:wrap;align-items:flex-start;gap:16px 24px}
  .kit-row+.kit-row,.kit-stack>*+* {margin-top:16px}
  .kit-state {display:grid;justify-items:start;gap:6px}
  .kit-state>small {color:var(--muted);font-size:12px;line-height:16px}
  .kit-paper {padding:16px;background:var(--sidebar-paper);border-radius:6px}
  .kit-window {border:1px solid var(--hairline);border-radius:8px;overflow:hidden;background:var(--bg)}
  .app {height:auto;overflow:visible;font:inherit;background:transparent}
  .app>#main.flat {display:block}
  .pop.kit-shown {position:static;margin-top:12px;max-width:100%;box-sizing:border-box}
  .pop.kit-shown.desktop {width:max-content}
  #main .compose-stack {max-width:none}`;
const sheets={
  app:[withStates(sharedCss+require('tips/card').css),withStates(baseCss),withStates(proposalsCss)],
  window:[withStates(sharedCss+require('workspace/styles')+require('workspace/tile-styles')+require('updates/button').css+require('agents/row-styles').replaceAll('#tree','.chat-strip')),withStates(baseCss)],
  sidebar:[withStates(require('sidebar/styles')+require('agents/row-styles')+require('sidebar/helper-styles')+require('sidebar/search-styles')),withStates(baseCss.replace(':host {display:block;',':host {display:block;background:transparent;'))]
};

require('settings/examples').takeStyles(sharedCss);
// Menus open outside the blocks. Give the page the variables and the popup styles, not the rest.
{
  const page=new CSSStyleSheet();
  page.replaceSync(sharedCss);
  const keep=rule=>rule.selectorText?/(^|,)\s*(:root|\[data-theme|\.pop|\.desktop|\.submenu|\.commands|\.picker-search|\.attach-icon|\.ico)/.test(rule.selectorText):false;
  for(let i=page.cssRules.length-1;i>=0;i--)if(!keep(page.cssRules[i]))page.deleteRule(i);
  document.adoptedStyleSheets=[page];
}

const sections=[];
function section(id,title,note,blocks){sections.push({id,title,note,blocks})}
// One state of an element with its name below.
const state=(name,html)=>`<div class="kit-state">${html}<small>${name}</small></div>`;
const row=(...items)=>`<div class="kit-row">${items.join('')}</div>`;
const harness=id=>sidebar.harnessIcon(id);
require('agents/icon').setAgents({piLogo:product.PI_LOGO,harnesses:product.harnesses});
const {nowHtml,nowTextHtml,faultHtml,askHtml}=require('agents/views');
// The icons of the agents that work or wait perform, as in the product.
function performIn(root){
  const stage=agent=>agent.querySelectorAll(agent.matches('.s-needs')?'.harness,.light':'.harness');
  require('agents/performers').createTroupe(agent=>[...stage(agent)])([...root.querySelectorAll('.s-working')],[...root.querySelectorAll('.s-needs')],[...root.querySelectorAll('.s-waiting')]);
}
const paneButton=(svg,label,cls='',attrs='')=>`<button class="icon-button ${cls}" title="${label}" aria-label="${label}" ${attrs}>${svg}</button>`;
const button=(label,cls='',attrs='')=>`<button class="ui-btn ${cls}" ${attrs}>${label}</button>`;
const check=(label,type,attrs='',cls='')=>`<label class="ui-check"><input type="${type}" class="${cls}" ${type==='checkbox'&&cls?'role="switch"':''} ${attrs}>${label}</label>`;
const chatIcon=name=>require('action-icons').library(name,'data:image/svg+xml,'+encodeURIComponent(sidebar.chatIconSources[name]),'harness',{svg:sidebar.chatIconSources[name]});

// A press on the anchor of an open menu closes it, as in the product.
function menu(button,options){
  let wasOpen;
  button.addEventListener('pointerdown',()=>{wasOpen=Pop.isOpen()&&Pop.anchor===button});
  button.addEventListener('click',()=>{
    if(!wasOpen)Pop.open({anchor:button,onPick(){},...options()});
    wasOpen=false;
  });
}

// The same menu drawn open and fixed in the block, so its look is visible without a press.
function openMenu(root,options){
  const {width,desktop,filter,placeholder,items}=options;
  const el=document.createElement('div');
  el.className='pop show kit-shown'+(desktop?' desktop':'');el.inert=true;
  if(width)el.style.width=width+'px';
  el.innerHTML=(filter?`<input class="pop-filter" placeholder="${placeholder}">`:'')+'<div class="pop-list"></div>';
  root.append(el);
  Object.assign(Object.create(Pop),{el,items,desktop,filter,sel:items.findIndex(i=>!i.head&&!i.sep&&!i.off),child:null}).render();
}
function menuBlock(root,options){
  menu(root.querySelector('button'),options);
  openMenu(root,options());
}

// The same for a menu that draws its own content.
function viewBlock(root,view){
  menu(root.querySelector('button'),()=>({view:view()}));
  const shown=view(),el=document.createElement('div');
  el.className='pop show kit-shown '+shown.className;el.inert=true;el.style.width=shown.width+'px';
  root.append(el);
  shown.mount(el);
}
const sampleModels=()=>product.modelPicker({models:product.modelCatalog.list(product.piAgent),current:'gpt-6.3-astra',
  recent:product.modelCatalog.recent(product.piAgent).map(product.modelCatalog.find),pick(){},compactAndPick(){}});

// The voices of a chat. Listen changes only its button here, without a sound.
const sampleVoices=()=>{
  let heard;
  const rows=(...names)=>names.map(name=>({id:name,name,canListen:true})),view=product.choiceMenu({name:'chat-voices',label:'Voice',current:'settings',start:'ElevenLabs v4 Turbo',
    general:[{id:'settings',name:'As in Settings',note:'Nikolay'},{id:'nobody',name:'Nobody speaks'}],
    groups:[{name:'Supertonic 3',rows:rows('Male 1','Male 2','Female 1','Female 2')},{name:'ElevenLabs v4 Turbo',rows:rows('Nikolay','Marina','Sarah','George')}],
    search:'Search voices and models',facts:()=>'<b>OpenRouter · $0.03 per minute</b>',more:{name:'Add…',title:'Set up more in Settings',run(){}},
    sound:{playing:()=>heard,listen({id}){heard=heard===id?undefined:id;view.update()}},pick(){}});
  return view;
};

function showBlocks(){
  const contents=document.getElementById('contents'),page=document.getElementById('blocks');
  for(const {id,title,note,blocks} of sections){
    contents.insertAdjacentHTML('beforeend',`<section><h2>${title}</h2>${blocks.map(b=>`<a href="#${b.id}" data-status="${b.status??'live'}">${b.name}</a>`).join('')}</section>`);
    const part=document.createElement('section');
    part.className='kit-section';part.id=id;
    part.innerHTML=`<h2>${title}</h2><p>${note}</p>`;
    for(const block of blocks){
      const status=block.status??'live';
      const el=document.createElement('article');
      el.className='kit-block';el.id=block.id;el.dataset.status=status;
      el.innerHTML=`<header><h3>${block.name}</h3><button class="kit-id" title="Copy the block name">${block.id}</button>
        ${status==='proposal'?'<span class="kit-status">Proposal, not in the product</span>':''}${block.note?`<p>${block.note}</p>`:''}</header><div class="kit-stage"></div>`;
      const root=el.lastElementChild.attachShadow({mode:'open'});
      root.adoptedStyleSheets=sheets[block.sheet??'app'];
      root.innerHTML=block.html();
      // Links inside an example must not leave the page.
      root.addEventListener('click',event=>{if(event.target.closest('a'))event.preventDefault()});
      part.append(el);
      block.setup?.(root);
    }
    page.append(part);
  }
  page.addEventListener('click',async event=>{
    const button=event.target.closest('.kit-id');
    if(!button)return;
    const id=button.closest('.kit-block').id;
    await navigator.clipboard?.writeText(id).catch(()=>{});
    button.textContent='Copied';
    setTimeout(()=>{button.textContent=id},1200);
  });
  document.querySelector('.kit-filter').addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    for(const other of button.parentElement.children)other.setAttribute('aria-pressed',other===button);
    const show=button.dataset.show;
    for(const el of document.querySelectorAll('.kit-block,#contents a'))el.hidden=!!show&&el.dataset.status!==show;
    for(const el of document.querySelectorAll('.kit-section,#contents section'))el.hidden=![...el.querySelectorAll('.kit-block,a')].some(x=>!x.hidden);
  });
  const links=new Map([...contents.querySelectorAll('a')].map(a=>[a.hash.slice(1),a]));
  function follow(){
    const blocks=[...document.querySelectorAll('.kit-block:not([hidden])')];
    const current=blocks.findLast(el=>el.getBoundingClientRect().top<120)??blocks[0];
    for(const [id,a] of links)a.classList.toggle('current',id===current?.id);
  }
  // Inside the prototype the page has no address of its own, and a plain # link would leave it.
  if(location.protocol==='about:')contents.addEventListener('click',event=>{
    const link=event.target.closest('a');
    if(!link)return;
    event.preventDefault();
    document.getElementById(link.hash.slice(1)).scrollIntoView();
  });
  addEventListener('scroll',follow,{passive:true});
  if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
  follow();
}
