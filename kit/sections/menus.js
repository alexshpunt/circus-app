const actionIcon=require('action-icons');
const {projectIcon,projectColors}=sidebar;
const website={icon:'Code block',color:'Teal'};
const nothing=()=>{};
const projectRows=(look,name)=>[
  {head:name,icon:projectIcon(look),color:projectColors[look.color]},
  {name:'Rename',key:'F2',icon:actionIcon('rename'),run:nothing},
  {name:'Change Icon',icon:projectIcon(look),run:nothing},
  {name:'Change Color',icon:'<span class="color-dot" style="background:'+projectColors[look.color]+'"></span>',run:nothing},
  {name:'Set Default Folder',value:'website',icon:actionIcon('folder'),run:nothing}];
const chatRows=(name,agent,{color,note}={})=>[
  {head:name,icon:harness(agent),color,note},
  {name:'Restart',icon:actionIcon('restart'),run:nothing},
  {name:'Fork',icon:actionIcon('branch'),off:!!note,run:nothing},
  {name:'Rename',key:'F2',icon:actionIcon('rename'),run:nothing},
  {name:'Change Icon',icon:harness(agent),run:nothing},
  {name:'Stop',icon:actionIcon('stop'),off:!note,run:nothing},
  {},
  {name:'Delete',danger:true,icon:actionIcon('trash'),run:nothing}];
const appRows=[
  {name:'Settings…',key:'Ctrl+,',icon:actionIcon('settings'),run:nothing},
  {name:'Command Palette…',key:'Ctrl+Shift+P',icon:actionIcon('terminal'),run:nothing}];
// The menu of the product, drawn open and fixed in its place.
const slot='<div class="kit-menu"></div>';
function shownMenu(place,name,rows){
  const menu=require('row-menu')({root:place,name}).draw(rows);
  menu.classList.add('show','kit-shown');menu.inert=true;
  return menu;
}
const shownMenus=(name,...lists)=>root=>root.querySelectorAll('.kit-menu').forEach((place,n)=>shownMenu(place,name,lists[n]));
const card=(name,icon,kind)=>'<div data-kind="'+kind+'" tabindex="0" style="display:flex;align-items:center;gap:8px;width:190px;height:34px;padding:0 10px;box-sizing:border-box;border-radius:6px;background:var(--raised-fill);box-shadow:var(--raised-edge)"><span style="display:grid;width:16px;height:16px">'+icon+'</span>'+name+'</div>';
section('menus','Menus','Lists of actions. The menu of the right button and the menu under a button are one element, row-menu.js: one look, the same keys and the same focus.',[
  {id:'context-menu',name:'Menu of the right button',note:'The menu covers the row that it belongs to, so its head names the object: icon, name and color. The state stands at the right, in the words of the sidebar. In code: context-menu.js.',
    html:()=>row(state('Project',slot),state('Chat',slot),state('Chat with its own color, waits for you',slot)),
    setup:shownMenus('sidebar-menu',projectRows(website,'Website'),chatRows('Backend','claude'),chatRows('A long name of a chat that does not fit','codex',{color:projectColors.Violet,note:'Needs you'}))},
  {id:'menu-live',name:'Try it',note:'Press the right button on a card, or focus a card and press Shift+F10. Arrows move, Enter runs, Escape brings the focus back.',
    html:()=>'<div class="kit-paper" style="width:max-content;max-width:100%;box-sizing:border-box"><div class="field kit-row">'+card('Website',actionIcon('folder'),'project')+card('Backend',harness('claude'),'chat')+'</div></div><div class="live"></div>',
    setup:root=>{
      require('context-menu')({area:root.querySelector('.field'),root:root.querySelector('.live'),name:'sidebar-menu',at:({target})=>target.closest('[data-kind]'),
        items:target=>target.dataset.kind==='project'?projectRows(website,'Website'):chatRows('Backend','claude')});
    }},
  {id:'menu-dropdown',name:'Dropdown of a button',note:'The same menu without a head: the button above it already says what it belongs to. It opens below the button, and a second press closes it.',
    html:()=>button('Circus','open','aria-haspopup="menu" aria-expanded="false"')+'<div class="live"></div>',
    setup:root=>{
      const button=root.querySelector('.open'),menu=require('row-menu')({root:root.querySelector('.live'),name:'brand-menu'});
      button.onclick=()=>{
        if(menu.isOpen())return menu.close();
        menu.open(appRows,element=>{
          const {left,bottom}=button.getBoundingClientRect();
          Object.assign(element.style,{left:left+'px',top:bottom+4+'px'});
        },button);
      };
    }},
  {id:'menu-rows',name:'Rows',note:'A row at rest is flat. Under the pointer or with the focus it is a raised plate, held down it is sunken. Every row of a menu has an icon, or none has one. An icon shows the value of now where there is one, such as the color of the project. Where one row of a list is always set, it stays sunken. Delete is red and the last, below a line.',
    html:()=>row(state('With icons',slot),state('Without icons',slot),state('One of them is set',slot)),
    setup:root=>{
      const [first,second,third]=root.querySelectorAll('.kit-menu');
      shownMenu(third,'width-menu',[{name:'Wide Text',chosen:true},{name:'Medium Text',chosen:false},{name:'Narrow Text',chosen:false}]);
      const menu=shownMenu(first,'sidebar-menu',[
        {name:'At rest',icon:actionIcon('branch')},{name:'Under the pointer',key:'F2',icon:actionIcon('rename')},{name:'Held down',icon:actionIcon('restart')},
        {name:'With a value',value:'website',icon:actionIcon('folder')},{name:'Not now',icon:actionIcon('stop'),off:true},{},{name:'Delete',danger:true,icon:actionIcon('trash')}]);
      const rows=menu.querySelectorAll('.pop-row');
      rows[1].classList.add('is-focus');rows[2].classList.add('is-active');
      shownMenu(second,'tab-menu',[{name:'At rest'},{name:'Under the pointer',key:'Ctrl+W'},{name:'Not now',off:true}]).querySelectorAll('.pop-row')[1].classList.add('is-focus');
    }},
  {id:'brand-menu',name:'Menu of the app',note:'What belongs to the whole app and not to one chat. It opens below the name in the sidebar.',html:()=>slot,setup:shownMenus('brand-menu',appRows)},
  {id:'tab-menu',name:'Menu of a tab',note:'The right button on any tab opens it at the pointer. All tabs follow the same rules as in a browser: the middle button closes, Ctrl+T opens, Ctrl+Shift+T brings back. A new row of tabs takes them from tabs/index.js.',html:()=>slot,
    setup:shownMenus('tab-menu',[{name:'Close',key:'Ctrl+W'},{name:'Close Others'},{name:'Close to the Right',off:true},{},{name:'Reopen Closed Tab',key:'Ctrl+Shift+T'}])},
  {id:'folder-menu',name:'Choice of a folder',sheet:'sidebar',note:'The same for a new chat, for the default folder of a project and for a new project. First the last eight folders on the machine, then the dialog that finds any other one. The app opens the dialog of Windows for this computer, and the dialog here for other machines. In code: folders/index.js.',
    html:()=>'<button class="open" style="padding:0 12px;border-radius:6px;background:var(--composer,#fbf7ee);box-shadow:var(--raised-edge,0 0 0 1px #36240922)">Choose a folder</button><div class="live"></div>',
    setup:root=>{
      const samples=require('folders/samples'),button=root.querySelector('.open');
      let current='~/dev/shop';
      const open=require('folders/index')({root:root.querySelector('.live'),folders:{
        here:'laptop-wsl',nameOf:()=>'laptop · WSL',recent:machine=>samples.recent[machine],use:nothing,systemDialog:nothing,look:samples.look
      }});
      button.onclick=()=>open({at:button,button,current,automatic:true,choose:path=>{current=path;button.textContent=path||'Automatic'}});
    }},
  {id:'list',name:'List with a filter',note:'Opens the real list. Type to filter, use the arrows and Enter.',html:()=>button('Open list'),
    setup:root=>menuBlock(root,()=>({filter:true,width:300,placeholder:'Filter',items:[{head:'Agents'},...['Pi','Claude Code','Codex','Antigravity'].map((name,i)=>({name,lead:harness(['pi','claude','codex','antigravity'][i]).replace('class="harness"','class="harness-logo"'),check:!i,current:!i})),{sep:true},{name:'OpenCode',desc:'Not installed on this machine',off:true}]}))},
  {id:'app-menu',name:'Menu with a submenu',note:'The compact desktop menu from the caption and the panel header.',html:()=>button('Open menu'),
    setup:root=>menuBlock(root,()=>({desktop:true,items:[{name:'New window',key:'Ctrl+Shift+N'},{name:'Open recent',submenu:()=>[{name:'Website'},{name:'Product name'},{name:'Budget'}]},{sep:true},{name:'Rename…',key:'F2'},{name:'Archive',off:true}]}))},
  {id:'attach-menu',name:'Menu with descriptions',note:'From the plus in the composer.',html:()=>button('Open menu'),
    setup:root=>menuBlock(root,()=>({width:270,items:[['file','File…','Image, video, audio or document'],['skill','Skill','Load instructions for a task'],['prompt','Prompt','Insert a saved prompt']].map(([i,name,desc])=>({name,desc,lead:'<span class="attach-icon">'+composerIcon(i)+'</span>'}))}))},
  {id:'picture-menu',name:'Menu of a picture',note:'Opens with the right button on any picture. After a press, Copy says “Copied”, and the menu closes.',html:()=>'<div class="pop row-menu picture-menu kit-shown" role="menu"><button class="pop-row" role="menuitem">Copy</button><button class="pop-row" role="menuitem">Save</button></div>'},
]);
