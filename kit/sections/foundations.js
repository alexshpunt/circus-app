const colors={
  Surfaces:['--bg','--sidebar-paper','--composer','--card','--card-inner','--bubble','--hairline','--input'],
  Text:['--text','--ink-secondary','--muted','--icon'],
  States:['--hover','--selected','--chosen','--chosen-ink','--row-focus','--accent'],
  Meaning:['--ok','--err']
};
const swatchCss=`<style>
  .swatches {display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
  .swatches i {display:block;height:40px;margin-bottom:4px;border-radius:6px;box-shadow:inset 0 0 0 1px #0000001a}
  .swatches small {display:block;color:var(--muted);font-variant-numeric:tabular-nums}
  h4 {margin:20px 0 8px;font:inherit;font-weight:600} h4:first-of-type {margin-top:0}
  .lift {width:150px;height:64px;border-radius:11px;background:var(--composer)}
  .icons {display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:4px}
  .icons div {display:grid;justify-items:center;gap:6px;padding:10px 4px;border-radius:6px;color:var(--ink-secondary)}
  .icons svg,.icons .ico {width:16px;height:16px;stroke-linecap:round;stroke-linejoin:round} .icons svg[stroke=black] {stroke:currentColor}
  .icons small {color:var(--muted);font-size:12px}</style>`;
const icon=(name,svg)=>`<div>${svg}<small>${name}</small></div>`;
const uiIcons=['task','epic','statistics','todo','document','place','verified','links','remarks','stepLater','priority1','priority2','priority3','priority4','panel','side','bottom','window','file','folder','newProject','newChat','newTab','clown','newClown','archive','trash','clear','resources','memory','home','calendar','picture','export','history','changes','browser','terminal','extension','skill','prompt','branch','timer','machine','reasoning','mic','find','lock','select','sleep','done','stepNow','stepNext','stepOff','address','star','smile','people','person','paw','food','planet','sport','lightbulb','heart','flag'];
const textIcons=['copy','goto','quote','comment','file','skill','prompt','machine','folder','branch','reasoning','mic','read-aloud','read-stop','side','bottom'];
const signs=['plus','close','expand','collapse','send','stop','wave','menu','attach','actHide','actShow','latest','spinner'];
const lineIcon=name=>['copy','goto',...signs.slice(7)].includes(name)?ICONS[name]:textIcon(name);
const iconGrid=(names,draw)=>'<div class="icons">'+names.map(n=>icon(n,draw(n))).join('')+'</div>';
section('foundations','Foundations','Values that every block takes. Change them in one place and the product and this page follow.',[
  {id:'colors',name:'Colors',note:'Token names from kit.css.',html:()=>swatchCss+Object.entries(colors).map(([name,tokens])=>`<h4>${name}</h4><div class="swatches">${tokens.map(t=>`<div><i style="background:var(${t})"></i>${t.slice(2)}<small>${getComputedStyle(document.documentElement).getPropertyValue(t)}</small></div>`).join('')}</div>`).join('')},
  {id:'chat-colors',name:'Chat and project colors',note:'Eight ready colors. A chat takes 12% over its card, a project 14%.',html:()=>swatchCss+`<div class="swatches" style="color-scheme:light">${Object.entries(sidebar.projectColors).map(([name,c])=>`<div><i style="background:${c}"></i>${name}</div>`).join('')}</div>`},
  {id:'type',name:'Type',note:'All text takes one of these styles, as font:var(--font-body). Weight and color show the hierarchy. Do not write a size of your own.',html:()=>`
    <div class="kit-stack"><div style="font:var(--font-large)">--font-large: greeting in an empty window, 26/34</div><div style="font:var(--font-title)">--font-title: title of a panel or a page in it, 14/20 semibold</div>
    <div style="font:var(--font-body)">--font-body: all other text, 13.2/18.7. Messages, rows, tabs and controls.</div>
    <div style="font:var(--font-body);font-weight:600">Name in a row: --font-body, semibold</div>
    <div style="font:var(--font-body);color:var(--muted)">Secondary text, notes and times: --font-body, muted</div>
    <div style="font:var(--font-small);color:var(--muted)">--font-small: only in tooltips, menus and hints that have it today, 12/18. Not for a new view.</div>
    <div id="main"><span style="font:var(--font-code)">--font-code: npm run build</span></div></div>`},
  {id:'elevation',name:'Edges and shadows',html:()=>swatchCss+row(
    state('Row and card: raised-edge','<div class="lift" style="box-shadow:var(--raised-edge)"></div>'),
    state('Panel: composer-shadow','<div class="lift" style="box-shadow:var(--composer-shadow)"></div>'),
    state('Overlay: shadow','<div class="lift" style="box-shadow:var(--shadow)"></div>'))},
  {id:'cursors',name:'Cursors',note:'Dark with a white edge. The white cursors of Windows get lost on the paper. Point at a field to see its cursor.',html:()=>swatchCss+'<div class="swatches">'+['text','column','row','corner','corner-left'].map(name=>`<div><i style="background:var(--card);cursor:var(--cursor-${name})"></i>cursor-${name}</div>`).join('')+'</div>'},
  {id:'ui-icons',name:'Interface icons',note:'Color in Circus and monochrome lines in Minimal. Use these icons for the interface around the text: panels, menus, sidebar, commands. 16 px box, the drawing takes 15. In code: composerIcon.',html:()=>swatchCss+iconGrid(uiIcons,n=>ICONS[n]||composerIcon(n))},
  {id:'text-icons',name:'Text icons',note:'The line set, in the color of the text. Use it for actions on text, marks inside it, the composer and its status row. 16 px box, the drawing takes 13, the line is 1.1 px. In code: textIcon.',html:()=>swatchCss+iconGrid(textIcons,lineIcon)},
  {id:'signs',name:'Signs',note:'Arrows, plus, close and other marks without a body. Plain, next to either set.',html:()=>swatchCss+iconGrid(signs,lineIcon)},
  {id:'chat-icons',name:'Icons of agents, chats and projects',note:'The marks of the agents come from the pack in src/agents/marks, one SVG file for each set. A mark without a color drawing has its one color in each set. The library is shared by chats and projects. Color in Circus, plain colors in Minimal. The library has '+Object.keys(sidebar.chatIconSources).length+' icons.',html:()=>swatchCss+'<div class="icons">'+
    Object.keys(require('agents/marks').line).map(id=>icon(id,harness(id))).join('')+Object.keys(sidebar.chatIconSources).map(n=>icon(n,chatIcon(n))).join('')+'</div>'},
]);