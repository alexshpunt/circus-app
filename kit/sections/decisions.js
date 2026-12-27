// Count values in the product stylesheet, so the list shrinks as the styles come together.
const css=sharedCss+require('sidebar/styles');
function count(pattern){
  const found=new Map();
  for(const [,value] of css.matchAll(pattern))found.set(value,(found.get(value)??0)+1);
  return [...found].sort((a,b)=>parseFloat(a[0])-parseFloat(b[0]));
}
const style=`<style>.values {display:flex;flex-wrap:wrap;gap:12px 20px;font-variant-numeric:tabular-nums} .values div {display:grid;justify-items:center;gap:4px} .values small {color:var(--muted);font-size:12px} .values i {display:block;width:40px;height:32px;background:var(--composer);box-shadow:var(--raised-edge)} .fix {margin-top:16px;color:var(--ink-secondary)} .ring {width:72px;height:32px;border-radius:6px;background:var(--bg)}</style>`;
const fix=text=>`<p class="fix"><strong>Suggested:</strong> ${text}</p>`;
const fill=c=>`<div class="ring" style="background:${c}"></div>`;
section('decisions','To decide together','The product grew these differences by accident. The numbers come from its current styles.',[
  {id:'decide-radius',name:'Corner radius',html:()=>style+'<div class="values">'+count(/border-radius:\s*([\d.]+px)\s*[;}]/g).map(([v,n])=>`<div><i style="border-radius:${v}"></i>${v}<small>${n}×</small></div>`).join('')+'</div>'+fix('6 px for controls and rows, 11 px for panels, menus and dialogs, round for pills.')},
  {id:'decide-text',name:'Text size',html:()=>style+'<div class="values">'+count(/(?:font-size:\s*|font:[^;}]*?\s?)([\d.]+px)/g).map(([v,n])=>`<div><span style="font-size:${v};line-height:32px">Aa</span>${v}<small>${n}×</small></div>`).join('')+'</div>'+fix('13.2 px for text and 12 px for details. 14 px only for panel titles.')},
  {id:'decide-hover',name:'Hover fill',html:()=>style+row(state('hover',fill('var(--hover)')),state('selected, blue',fill('var(--selected)')),state('text at 7%',fill('color-mix(in srgb,var(--text) 7%,transparent)')),state('sidebar',fill('#ebe3d5')),state('sidebar button',fill('#3624091c')))+fix('text at 7% everywhere. It works on any background, and blue then always means chosen.')},
  {id:'decide-focus',name:'Focus color',html:()=>style+row(...[['accent','var(--accent)'],['row-focus','var(--row-focus)'],['panel-accent','#265cae']].map(([n,c])=>state(n,`<div class="ring" style="outline:2px solid ${c}"></div>`)))+fix('row-focus everywhere.')},
  {id:'decide-red',name:'Error color',html:()=>style+row(...[['err','var(--err)'],['sidebar error','#a62626'],['failed row','#b15555']].map(([n,c])=>state(n,fill(c))))+fix('one red for text, and the same red mixed into the background for rows.')},
  {id:'decide-menus',name:'Menus and popups',html:()=>style+row(...[['List','8px'],['App menu','3px'],['Text menu','10px'],['Chat settings','11px'],['Tool view','9px'],['Dialog','12px'],['Sidebar dialog','6px']].map(([n,r])=>state(n+', '+r,`<div style="width:104px;height:56px;border-radius:${r};background:var(--bg);box-shadow:var(--shadow)"></div>`)))+fix('one surface with 11 px corners. Rows inside keep one height, 28 px.')},
]);