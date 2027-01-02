const at=(h,m,s)=>new Date(2026,0,1,h,m,s).getTime();
const calls=[
  {t:'09:15:01',name:'read',args:'Brief.md',durationMs:38,result:'Two plans, monthly and yearly billing.'},
  {t:'09:15:02',name:'write',args:'Pricing.html',durationMs:1760,result:'Saved the interactive pricing preview.'},
  {t:'09:15:09',name:'bash',cmd:'npm run check',args:'npm run check',durationMs:4200,exit:1,fail:true,result:'1 of 14 checks failed: the yearly total is missing.'},
  {t:'09:15:14',name:'read',args:'checks/pricing.test.js',live:true}
];
const thought=product.thoughtHtml({at:at(9,15,1),text:'The brief asks for two plans. Show the monthly rate and the amount due up front.'},0,'t0');
const fromAgent=(step,message,name,agent,open)=>product.agentMessageHtml({id:'kit-'+step,turn:0,step,message,name,agent,tip:name,open,body:'<p>'+esc(message.text)+'</p>',
  buttons:'<button title="Go to '+name+'">'+ICONS.goto+'</button><button title="Copy">'+ICONS.copy+'</button>'});
const notices=[
  {t:'09:15:03',severity:'error',title:'Extension failed: /home/ada/shop-notes/src/index.ts',text:'No open tab.',count:30,last:at(9,15,40)},
  {t:'09:15:05',severity:'warning',title:'Disk is almost full',text:'',count:1},
  {t:'09:15:06',severity:'info',title:'Compacted session trimmed: 4 MB → 3 MB',text:'',count:1},
  {t:'09:15:08',severity:'warning',title:'',text:'529 Overloaded',count:1,durationMs:6100,retry:{attempt:2,limit:3,state:'answered',tries:[{attempt:1,t:'09:15:08'},{attempt:2,t:'09:15:12'}]}},
  {t:'09:15:20',severity:'warning',title:'',text:'529 Overloaded',count:1,retry:{attempt:3,limit:3,state:'failed',tries:[]}}
];
const rows=list=>list.map((c,i)=>product.callHtml(c,0,i)).join('');
const inChat=html=>`<div id="main" class="flat"><div id="chat" style="padding:0">${html}</div></div>`;
const reply='<div class="reply md"><div class="response"><p>I built a working preview. Switch to <strong>Yearly</strong> to compare the rates.</p><ul><li>The trial buttons show the next step</li><li>Run <code>npm run check</code> before the release</li></ul><p>See <a href="#">Pricing.html</a>.</p></div></div>';
const markdown=require('markdown-it')('commonmark').enable('table');
require('copy-block').addTo(markdown,ICONS.copy);
const visits=[['shop.example','Lantern Shop',at(9,15,0)],['shop.example/brass','Brass lanterns',at(9,12,0)],['news.example/2025/lanterns','Lanterns light the harbor',at(-9,40,0)]].map(([url,title,time],id)=>({id,url,title,time}));
const user=text=>`<div class="u-wrap"><div class="bubble md"><p>${text}</p></div></div>`;
const composer=(placeholder,action,text='')=>`<div class="app"><div id="main" class="flat"><div class="compose-stack"><div class="draft-shell"><div class="composer" id="composer"><textarea id="input" rows="1" placeholder="${placeholder}">${text}</textarea><div class="crow"><button class="iconbtn" id="attach" aria-label="Add attachment">${composerIcon('plus')}</button><button class="iconbtn voice-action" aria-label="Dictate">${textIcon('mic')}</button><button class="sendbtn" id="send" aria-label="${action}">${composerIcon(action)}</button></div></div></div></div></div></div>`;
const levels=Array.from({length:60},(_,n)=>'<i style="--level:'+(Math.sin(n/9)<-.62?.06:.2+.8*Math.abs(Math.sin(n*1.7)*Math.cos(n*.37))).toFixed(2)+'"></i>').join('');
const bars=levels.match(/<i .*?<\/i>/g),byAgent=bar=>bar.replace('<i ','<i class="agent" ');
const talk=bars.slice(0,22).join('')+Array(14).fill(byAgent('<i style="--level:.06"></i>')).join('')+bars.slice(0,22).map(byAgent).join('');
const take=(phase,note='')=>`<div id="main" class="flat"><div class="compose-stack"><div class="draft-shell"><div class="composer recording blank" id="composer"><section id="dictation" class="sound-row" data-phase="${phase}"><button id="dropTake" class="plate" aria-label="Discard">${textIcon('close')}</button><div class="take-wave">${levels}</div><span class="note">${note}</span><span class="time">0:04</span><button id="retryTake" class="minibtn">Try again</button><button id="keepTake" class="plate" aria-label="Turn into text" ${phase==='recording'?'':'disabled'}>${textIcon('tick')}</button><button id="sendTake" aria-label="Turn into text and send" ${phase==='recording'?'':'disabled'}>${composerIcon('send')}</button></section></div></div></div></div>`;
const numbered=(word,n)=>Array.from({length:n},(_,i)=>word+' '+(i+1)).join('\n');
const fates={t:'09:16:31',name:'codemode',durationMs:74,open:true,actions:[
  {kind:'edit',path:'src/payments/store.js',before:'',after:numbered('new',9),ms:21},
  {kind:'edit',path:'src/payments/charge.js',before:numbered('line',12),after:numbered('line',14),ms:34},
  {kind:'edit',path:'src/payments/retry.js',before:numbered('old',20),after:numbered('new',16),ms:9},
  {kind:'edit',path:'src/payments/legacy.js',before:numbered('old',40),after:'',deleted:true,ms:5},
  {kind:'edit',path:'src/payments/gateway.js',from:'src/payments/pay.js',ms:4}]};
const changedFile=split=>{
  const changes=require('changes/example').find(file=>file.path.endsWith('gateway.js')),diff=product.editDiff(changes),{changeLayout}=product;
  const note='<button class="change-note" title="Comment on this change">'+composerIcon('comment')+'</button>';
  const code=changeLayout.html(diff.rows,split).replace(/<div class="code-row added"[^>]*>/,row=>row.replace('added','added hot')+note);
  return '<details class="changed-file action-row" open>'+changeLayout.head({name:changes.path,diff,changes})+'<div class="changed-code">'+code+'</div></details>';
};
const fileTree=()=>{
  const {fileTree,fileFate}=product,help={composerIcon,fileFate,esc};
  const rows=fileTree.rowsOf(require('changes/example')).map(row=>{
    const html=fileTree.rowHtml(row,help);
    if(row.all)return html.replace('<button','<button aria-selected="true"');
    if(row.name==='charge.js')return html.replace('<button','<button aria-current').replace(' hidden>','>').replace('<span></span>','<span>2</span>');
    // A hidden icon comes first in this block and would take the gradient of the visible one with it.
    const plain=html.replace(/<span class="tree-notes" hidden>.*<\/span>/,'');
    return row.name==='gateway.js'?plain.replace('tree-row','tree-row is-hover'):plain;
  }).join('');
  const tree='<nav class="file-tree"><input class="pop-filter" placeholder="Filter files…"><div class="tree-rows" role="tree">'+rows+'</div></nav>';
  return '<div id="docChanges" style="height:auto;width:340px;max-width:100%"><div class="changes-view" style="height:340px">'+tree+'</div></div>';
};
const filePage=(height,draw)=>{
  const page=document.createElement('div');
  page.className='review-page';page.style.height=height;
  draw(page);
  return '<div style="width:460px;max-width:100%;overflow:hidden;border-radius:8px;box-shadow:var(--sunken-edge)">'+page.outerHTML+'</div>';
};
const documentPage=()=>filePage('290px',page=>product.filePages({page,file:{unit:'Slide',pages:require('files/samples/pptx').slice(1,2)}},esc));
const sheetPage=()=>filePage('330px',page=>{
  product.fileSheet({page,file:{sheet:require('files/sheet-sample')}},{notes:{},esc});
  for(const cell of page.querySelectorAll('td[data-y="4"],td[data-y="5"]'))if(cell.dataset.x>0&&cell.dataset.x<4)cell.classList.add('review-current');
});
section('chat-blocks','Chat','Messages, work and the composer.',[
  {id:'message',name:'Message and reply',note:'One time for both, above the message. An extension can put an icon button or a mark next to Copy, such as an emoji. Fork stands only below an answer, and it is off while the answer goes on. History has the time of each step.',html:()=>inChat('<div class="u-time"><span>09:15:00</span></div>'+user('Can you put together a pricing page? I want to try the billing switch.')+'<div class="acts"><button class="iconbtn" title="Copy">'+ICONS.copy+'</button></div><div class="agent-stack"><div class="reply-wrap">'+reply+'<div class="acts left"><button class="iconbtn" title="Show in history">'+ICONS.goto+'</button><button class="iconbtn" title="Copy">'+ICONS.copy+'</button><button class="iconbtn" title="Fork from this answer">'+textIcon('branch')+'</button></div></div></div>')},
  {id:'insert',name:'Content in an answer',note:'Everything that an answer shows in place has this header: a file, some of its lines, a picture, a film, a page. The bar is that of Files. From the left: the name, which opens Files, the lines or the size, and the folder. Then Expand, only when the box hides a part, Open and Copy, always the last. An opened content has its full height, and its header stays at the top. In code: embeds/insert.js.',html:()=>inChat('<div class="reply md"><div class="response" id="inserts"></div></div>'),
    setup:root=>{
      const insert=require('embeds/insert')({icon:'<span class="ico">'+ICONS.copy+'</span>',give(){},changed:work=>work()});
      const openWith={button:(plate,file)=>()=>{plate.hidden=false;plate.innerHTML='<button class="main-cell">'+composerIcon('file')+'<span>Open</span></button><button class="menu-cell" title="Open in…" aria-label="Open in…">'+chevron()+'</button>'}};
      const lines=(from,to)=>Array.from({length:to-from+1},(_,i)=>product.codeRow({kind:'same',number:from+i,pieces:[{text:'const total'+(from+i)+' = price * count;'}]})).join('');
      for(const [from,to] of [[4,5],[7,60]]){
        const box=Object.assign(document.createElement('div'),{className:'reply-embed framed'});
        const element=Object.assign(document.createElement('div'),{className:'embed-text code-rows',innerHTML:lines(from,to)});
        const {parts}=insert({path:'src/pay.js',line:from,range:'lines '+from+'–'+to,note:'src',file:{},openWith,copies:'Copy these lines',view:{element,scrolls:true},onOpen(){}});
        box.append(...parts);root.querySelector('#inserts').append(box);
      }
    }},
  {id:'copy-block',name:'Copy of a block',note:'Every code block and table of a Markdown text has it: in the chat, in the message of the user, in a summary and in Files. A code block gives its code, a table its Markdown. A quote in an answer has it too. It is a line next to text, level with the first line. Next to a table it stands outside, so that the columns keep their alignment.',html:()=>inChat('<div class="reply md"><div class="response">'+markdown.render('Run the checks:\n\n```sh\nnpm install\nnpm run check\n```\n\n| Item | Budget |\n| --- | ---: |\n| Design | $900 |\n| Hosting | $100 |')+'</div></div>')},
  {id:'step-row',name:'Step row',note:'One row for every step in chat and History. Click to expand: the step becomes one box, its row is the top and stays in view while the parts scroll. A running step is only in the line below the work. Shown: thinking, done, failed, and one that waits for the user.',html:()=>inChat('<div class="work-group"><div class="work-list" style="margin:0 6px">'+thought+rows(calls)+'</div></div>')},
  {id:'notice-row',name:'Notice of the agent',note:'An error, a warning or a note between the steps. The same notice is one row with a count, and new tries of the model are one row that changes. After the work, an error stays in sight, the folded line counts the warnings, and a note is only inside. Click to expand: the whole text.',html:()=>inChat('<div class="work-list" style="margin:0 6px">'+notices.map((notice,i)=>product.noticeHtml(notice,1,'n'+i)).join('')+'</div>')},
  {id:'agent-message',name:'Message of another agent',note:'A step, never a bubble on the side of the user. The icon and the name of the chat that sent it, what happened, and the start of the text. Click to expand: the whole text. Go to opens that chat. During the work it stands between the steps, and one that woke the agent stands before the reply. In code: message/from-agent.js.',html:()=>inChat('<div class="work-group"><div class="work-list" style="margin:0 6px">'+fromAgent('m0',{t:'09:16:40',word:'finished',text:'The retry tests pass. One of them needs a longer timeout.'},'Retry tests','codex')+fromAgent('m1',{t:'09:16:52',word:'failed',bad:true,text:'The connection to the provider was lost.'},'Provider docs','pi')+fromAgent('m2',{t:'09:17:05',text:'The payment logs are ready. The failed charges are in the second half of the file.'},'Payment logs','claude',true)+'</div></div>')},
  {id:'step-results',name:'What a step did',note:'The row says what the agent did, not which tool it called. A script (codemode) comes first, then the list of its actions. Several changed files show at once. A failure shows without a click. Shown: files read, a search, edits by a script with one failure, a failed command and an edit.',html:()=>inChat('<div class="work-group"><div class="work-list" style="margin:0 6px">'+rows(product.paymentSteps.slice(0,5).map((call,i)=>({...call,open:i>0})))+'</div></div>')},
  {id:'file-fate',name:'Fate of a file',note:'New, deleted, renamed and rewritten files say so. An ordinary edit has no mark. Without data from the agent there is no mark either.',html:()=>inChat('<div class="work-group"><div class="work-list" style="margin:0 6px">'+rows([fates])+'</div></div>')},
  {id:'file-changes',name:'Changes of a file',note:'One card for each file in Changes. Its head stays in view while the lines scroll. The lines are those of an open step. Next to each other, both sides of a line stand level, and stripes fill the place that has no line. The button of a change shows on hover; here it is always visible.',html:()=>inChat('<div class="diff-page" style="padding:0;width:340px;max-width:100%">'+changedFile(false)+'</div><div class="diff-page" style="padding:0">'+changedFile(true)+'</div>')},
  {id:'file-tree',name:'Tree of files',note:'The way through Changes. A folder that holds only another folder shares its row with it. The sign before a name says edited, new, deleted or renamed. The fill is what the page shows: all files or one. The bar is the file at the top of the page while all files are there. The number counts the comments. Files uses the same tree with plain icons, folded folders and one file at a time. Shown floating, as in a narrow panel. In a wide one the tree stands next to the diff without a shadow.',html:()=>inChat(fileTree())},
  {id:'new-tab',name:'New tab',note:'The + of the side panel opens this page. Raised rows in the middle, one for each view, with a fact at the right. The first row has the focus, and the arrows go through them. The chosen view takes the place of the page. A view can add rows for what it has already, and a row with a chevron opens a menu.',html:()=>inChat('<div class="view-rows">'+[['Files','folder','14 files'],['Changes','changes','6 files'],['Terminal','terminal'],['dev-server','terminal','12 min'],['History','history']].map(([name,icon,facts])=>product.newTab.rowHtml({name,icon,facts},composerIcon)).join('')+'</div>')},
  {id:'field-row',name:'Row above the message field',note:'It opens, or it is only a line with a button. It has the look of the rows there that go to another place. The chevron stands on the right of the name. The note takes one line. On the right is a number or a button. The content scrolls inside of the row, so the field stays in view.',html:()=>inChat('<div class="field-rows"></div>'),
    setup:root=>{
      const add=(row,end,content,open)=>{
        const line=product.createFieldRow({opens:!!content});
        line.show(row);line.end.innerHTML=end;
        if(content){line.content.innerHTML=content;line.element.open=open}
        root.querySelector('.field-rows').append(line.element);
      };
      add({icon:composerIcon('branch'),name:'Release',note:'The branch waits for its checks, and nobody has to look at it before they are over'},'<small>2 of 5</small>','<p>The branch is ready.</p>',false);
      add({icon:composerIcon('file'),name:'Notes'},'','<p style="margin:0">Copy the old list first.<br>Then switch the readers.</p>',true);
      add({icon:composerIcon('prompt'),name:'Release bot',note:'Go on with the plan of the release, from the fourth step'},'<button class="minibtn">Add to my text</button>');
    }},
  {id:'answer-field',name:'Answer field',note:'The message field for an answer inside another block, such as a question of the agent. It is the same field for every free text: files with the plus, a drop and a paste, the emoji and the microphone. A place can only take something away. It has no Send and no conversation by voice, because it goes together with the other answers. A field that holds only text, such as the instructions in the settings, keeps the emoji and the microphone, and the recording becomes its words.',html:()=>'<div class="app">'+inChat('<div class="draft-shell"><div class="composer answer-field"><textarea class="answer-input" rows="1" placeholder="Your answer…"></textarea><div class="crow"><button class="iconbtn attach" title="Add file">'+composerIcon('plus')+'</button><span class="message-tools"><button class="iconbtn plate voice-action" title="Emoji and GIFs">'+textIcon('emoji')+'</button></span><button class="iconbtn plate voice-action" title="Record a voice message">'+textIcon('mic')+'</button></div></div></div>')+'</div>'},
  {id:'choice-rows',name:'Rows to choose from',note:'The rows of a new tab, when the user chooses one or several. A chosen row is pushed in and has a tick in the place of its number. A small button that stays on, such as Not needed, is pushed in the same way.',html:()=>inChat('<div class="view-rows">'+['In the host','In the page'].map((name,i)=>`<button class="view-row" role="radio" aria-checked="${!i}">${i?'<small>2</small>':textIcon('tick')}<span>${name}</span></button>`).join('')+'<div style="display:flex;gap:4px"><button class="minibtn" aria-pressed="true">Not needed</button><button class="minibtn">Cancel</button></div></div>')},
  {id:'content-split',name:'Content split',sheet:'window',note:'Something long to read above, something short to do below. The lower part is as low as its content, and the upper part takes the rest and scrolls. Drag the line, or use the arrow keys on it. It takes the pointer 5px on each side (token: grip-room), as every line between panes. A double click or Enter resets it.',html:()=>inChat('<div class="content-split" style="height:180px"><div style="padding:12px">'+reply+'</div><div class="sash column" tabindex="0" role="separator" aria-orientation="horizontal"></div><div style="padding:12px">Which way do we take?</div></div>')},
  {id:'browser-bar',name:'Bar of the browser',note:'The first bar has the page: the arrows, Reload, the sunken address field and the menu with the saved passwords, the bookmarks, the browsing history and the ordinary browser. The star in the field saves the page. A button inside a field is flat: lines in the color of icons, and the color drawing when it is on. The second bar has the annotations: Select element, then the drawing tools of a picture (not shown here) and the list. While a page loads, Reload is Stop. In a narrow panel Select element shows only its icon.',html:()=>inChat('<section class="browser review-frame" style="height:auto"><div class="review-head">'+product.browserBar.bar(textIcon,product.browserBar.menuTool(textIcon,'saved passwords, bookmarks, browsing history, open in your browser')).replace('<input ','<input value="example.com" ').replace('class="bookmark" hidden>','class="bookmark" aria-label="Remove the bookmark" aria-pressed="true">'+composerIcon('star'))+product.browserBar.noteBar.replace('></div>','>'+product.annotationButtons(composerIcon).inspect+product.annotationButtons(composerIcon).counter.replace('<span></span>','<span>2</span>')+'</div>')+'</div></section>')},
  {id:'address-list',name:'Suggestions under a field',note:'The list of the menus, under a field that keeps the focus. The first row is what Enter does. A row has the title and, in the muted color, the address. A bookmark has a star and stands above visited pages. The added part of a completed address is selected, so the next letter replaces it.',html:()=>inChat('<section class="browser" style="height:auto"><span class="address-box"><input class="address pop-filter" aria-label="Address or search"></span></section>'),
    setup:root=>{
      const field=root.querySelector('input');
      product.addressField({field,history:{suggest:async()=>({pages:visits.map((page,i)=>({...page,isSaved:!i})),completed:null})},urlOf:text=>'search:'+text,searchUrl:text=>'search:'+text,shownUrl:url=>url,readableUrl:url=>url,
        kit:{icon:composerIcon,esc,menu:({view})=>{
          const el=document.createElement('div');
          el.className='pop show kit-shown '+view.className;el.inert=true;
          root.querySelector('.browser').append(el);
          view.mount(el);
          return {isOpen:()=>true,place(){},close(){}};
        }}});
      field.value='lantern';
      field.dispatchEvent(new Event('input'));
    }},
  {id:'visits',name:'List of visits',note:'The browsing history, in the place of the page. Flat rows by days: the time, the title and the address. The cross removes one visit. In a narrow panel the address stands under the title. More visits come while the user scrolls. The bookmarks have the same list, without days and times.',html:()=>inChat('<section class="browser review-frame" style="height:260px"></section>'),
    setup:root=>{
      product.historyView({root:root.querySelector('.browser'),history:{list:async({search='',after})=>after?[]:visits.filter(({title})=>title.toLowerCase().includes(search.toLowerCase())),async removeVisit(){},async clear(){}},
        kit:{esc,icon:composerIcon,textIcon,menu:Pop.open.bind(Pop),toast(){}},readableUrl:url=>url,visit(){},openNew(){},repaint(){},leave(){}}).open();
      // The page of the kit keeps its focus.
      root.querySelector('.visits input').blur();
    }},
  {id:'file-page',name:'Page of a document',note:'PDF, Word and slides in Files. The page is a white sheet in every theme, as wide as the panel and at most 860px. Its text lies transparent over the drawing in the same place, so it can be selected. Paragraphs and figures can be picked with Select element.',html:()=>inChat(documentPage())},
  {id:'file-sheet',name:'Sheet of a workbook',note:'Excel files in Files. Letters, numbers and the sheets below stay in view. A press on a cell comments on it, a drag on a range; the range has the fill of the accent. A point at a cell shows its formula.',html:()=>inChat(sheetPage())},
  {id:'work-group',name:'Work group',note:'A flat text line. Open, it shows the steps on the paper. They make the chat longer and scroll with it. Open while the agent works, folded after. Point at the heading for the arrow to the same block in History.',html:()=>inChat(product.workGroupHtml({heading:'Worked for 13s',rows:thought+rows(calls.slice(0,2)),open:true})+'<div style="height:16px"></div>'+product.workGroupHtml({heading:'Worked for 1m 42s',rows:rows(calls.slice(0,2))}))},
  {id:'work-block',name:'Block in History',note:'The heading of the work group, with a hairline to the right, separates the blocks and folds its own. Point at it for the arrow to the same work in the chat. A jump from the chat lights up the whole block for a moment.',html:()=>inChat(product.workBlockHtml({heading:'Worked for 13s',rows:thought+rows(calls.slice(0,2))})+product.workBlockHtml({heading:'Worked for 1m 42s',rows:rows(calls.slice(0,2))}))},
  {id:'work-summary',name:'Work with a summary',note:'With work summaries on in the settings, a line about the work replaces the heading in the chat (first) and in History (below), and the block in History starts folded. The duration is in the column of the step durations. A long line wraps.',html:()=>inChat(product.workGroupHtml({summary:'Built the pricing page',duration:'13s',rows:rows(calls.slice(0,2)),open:true})+'<div style="height:16px"></div>'+product.workBlockHtml({summary:'Built the pricing page',duration:'13s',rows:rows(calls.slice(0,2))})+product.workBlockHtml({summary:'Compared the layouts of the plans and checked the billing switch',duration:'1m 42s',rows:rows(calls.slice(0,2)),open:true}))},
  {id:'work-part',name:'Long work in parts',note:'Work with more calls than the size in the settings gets a line for each part, also while the agent works. A part with a line is folded, so the latest steps stay in view. A part that the reader reads stays open. The same in History.',html:()=>inChat(product.workGroupHtml({summary:'Work so far',duration:'6m 12s',live:true,open:true,rows:product.workPartHtml({line:'Built the table of the plans',duration:'2m 03s',rows:rows(calls.slice(0,2))})+product.workPartHtml({line:'Connected the billing switch and fixed its rounding',duration:'3m 20s',rows:rows(calls.slice(0,2)),open:true})+rows(calls.slice(0,2))}))},
  {id:'queue',name:'Messages that wait',note:'One list above the message field, in the order in which the agent gets them. A row has the kind, the text in one line, when it goes and its buttons: send now, edit, remove. A press on the text shows all of it. The question of an answer is muted. An edit happens in the row and holds the ones below. A removed row gives its place to Undo. In a narrow list the buttons stay, and the question and the time go.',html:()=>'<div class="app">'+inChat('<div id="queued"></div>')+'</div>',
    setup:root=>{
      const list=[['steer','Use euros, please'],['followUp','**Which plan comes first?** The yearly one, because most customers choose it'],['followUp','Then update the brief']].map(([mode,value],i)=>({id:'w'+i,mode,value}));
      const actions=product.demoQueue({queue:()=>list,clock:{after:setTimeout},left(){},changed:()=>queue.paint(),run:{isWorking:()=>true,stop(){},next(){}}});
      const queue=product.queueList({element:root.querySelector('#queued'),actions,createField(changed){
        const element=document.createElement('div');
        element.className='composer answer-field';
        element.innerHTML='<textarea class="answer-input" rows="1"></textarea>';
        const [field]=element.children;
        field.oninput=()=>changed({text:field.value,files:[]});
        return {element,focus:()=>field.focus(),finish:async()=>true,write:()=>'',paint({text,placeholder}){if(field.value!==text)field.value=text;field.placeholder=placeholder}};
      },
        icons:{answer:composerIcon('done'),message:composerIcon('prompt'),now:textIcon('send-now'),edit:textIcon('draw-pen')},
        wordsOf:text=>text,draw(){},split:text=>({text,files:[]}),state:()=>({entries:list.map(entry=>[entry]),removed:actions.removed(),isWorking:true}),lost(){},leave(){}});
      queue.paint();
    }},
  {id:'suggestions',name:'Suggestions of the agent',note:'Buttons directly above the message field, after the end of the work. A press puts the text into the field, below what is there, and sends nothing. A long one has one line. They go away with the next message.',html:()=>'<div style="padding:0 2px"><div class="live"></div>'+composer('Write a message…','wave')+'</div>',
    setup:root=>{
      const field=root.querySelector('#input'),row=require('suggestions').create({choose(text){field.value=[field.value.trim(),text].filter(Boolean).join('\n\n');field.focus()}});
      row.paint(['Show the annual total','Compare it with the brief','Write a check that fails when the yearly total is missing again, also in a narrow window']);
      root.querySelector('.live').append(row.element);
    }},
  {id:'delivery',name:'Delivered message',note:'A message that the agent got in the middle of its work.',html:()=>inChat(user('Use euros, please')+'<div class="delivery delivered">'+product.deliveryIcons.check+'Delivered mid-turn</div>')},
  {id:'divider',name:'Divider with details',note:'Marks a point in the chat. Click to read the summary.',html:()=>inChat(product.compactDivider('c1',0,{time:'09:40:12',tokensBefore:182400})),setup:root=>{root.querySelector('.md').innerHTML='<p>The pricing page is ready. Two plans, monthly and yearly billing.</p>'}},
  {id:'composer',name:'Composer',note:'One line. The button changes with the state.',html:()=>'<div class="kit-stack">'+composer('Write a message…','wave')+composer('','send','Show the annual total on each plan')+composer('Steer the agent…','stop')+'</div>'},
  {id:'dictation-row',name:'Dictation',note:'The recording comes first, then the text. The row takes the places of the usual buttons: discard, turn into text, turn into text and send.',html:()=>'<div class="kit-stack">'+take('recording')+take('working','Transcribing…')+take('failed','No text came back. The recording is kept.')+'</div>'},
  {id:'voice-call',name:'Voice conversation',note:'Runs by itself, and the user can only end it. Both sides appear in the chat. Dark is the voice of the user. The color of the chat is the agent: dots while it works, a wave while it speaks.',html:()=>`<div id="main" class="flat"><div class="compose-stack"><div class="draft-shell"><div class="composer recording blank"><section id="call" class="sound-row"><div class="take-wave">${talk}</div><button id="endCall" aria-label="End the conversation">${composerIcon('stop')}</button></section></div></div></div></div>`},
  {id:'attachment',name:'Attached file',html:()=>'<div id="main">'+[['Brief.md','4 KB'],['A long file name that does not fit into the space.pdf','1.2 MB']].map(([n,s])=>`<span class="resource" style="max-width:calc(100% - 4px)"><span class="filename">${textIcon('file')}<span>${n}</span><small>${s}</small></span></span>`).join(' ')+'</div>'},
  {id:'jump',name:'Jump to latest',note:'Shows after the reader scrolls up.',html:()=>'<div id="main"><button id="jump" class="show" style="margin:0">Jump to latest</button></div>'},
]);