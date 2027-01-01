const {tools:selectionTools}=selectionToolbar(composerIcon,{},false,false,true,'off');
const {tools:commentTools}=selectionToolbar(composerIcon,{reaction:'👍'},true,false,true,'off');
section('overlays','Overlays','Everything else that opens over the content. Lists of actions are in Menus. Each one has a shadow, closes on Escape and returns the focus.',[
  {id:'model-menu',name:'Model menu',note:'Providers on the left, models on the right. The search covers both. The chosen row is pushed in, and the line below tells about the marked model.',html:()=>button('Open models'),
    setup:root=>viewBlock(root,sampleModels)},
  {id:'choice-menu',name:'Choice from many',note:'The same form as the model menu, for the voices and transcribers of a chat. The rows above the voices stand in each group. Listen plays a sample and does not choose. In code: choice-menu.js, and kit.choose() in an extension.',html:()=>button('Open voices'),
    setup:root=>viewBlock(root,sampleVoices)},
  {id:'level-scale',name:'Level scale',note:'The ring marks the default of the model. Hover over a stop to see its name. The scale stays open while you try levels.',html:()=>button('Open levels'),
    setup:root=>viewBlock(root,()=>product.levelPicker({levels:product.sharedLevels,normal:'medium',level:'high',set(){}}))},
  {id:'selection-toolbar',name:'Toolbar over a selection',note:'Shows after the user selects text in a reply.',html:()=>'<div class="format-menu format-bar feedback-popup" style="position:static;width:max-content;max-width:100%">'+selectionTools+'</div>'},
  {id:'comment-popup',name:'Comment popup',note:'Opens from the toolbar, over the chat and over a file in Files. Comment is pushed in while the field is open. The microphone is pushed in during a recording, and is there only when the message field has one. The reactions share one plate.',html:()=>'<div class="format-menu feedback-popup wide" style="position:static;max-width:100%">'+commentTools+'<textarea rows="2" aria-label="Comment or question" placeholder="Comment or ask a question…"></textarea><div class="edit-actions"><button class="minibtn">Ask agent</button><button class="minibtn">Add annotation</button><button class="mainbtn">Send now</button></div></div>'},
  {id:'attachments',name:'Attachments',note:'The same shelf in the composer and in a comment, above the text. A click on a picture opens the preview, the cross removes it. Arrows show when the files do not fit.',html:()=>'<div class="format-menu feedback-popup wide" style="position:static;max-width:100%"></div>',
    setup:root=>{
      const assets=new Map(['#4a6fe3','#208579','#b37317','#ba5076'].map((color,i)=>['file-'+i,{name:'Picture '+(i+1),color}]));
      let list=[...assets.keys()];
      const shelf=require('editor/attachment-shelf')({assets,chevron:product.chevron,preview(){},remove(index){list=list.filter((_,i)=>i!==index);shelf.paint(list)},assetView(src){
        const {name,color}=assets.get(src),img=document.createElement('img');
        img.alt=name;img.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="110" height="64"><path fill="'+color+'" d="M0 0h110v64H0z"/></svg>');
        return img;
      }});
      root.querySelector('.feedback-popup').append(shelf.element);shelf.paint(list);
    }},
  {id:'dialog',name:'Dialog',sheet:'sidebar',note:'A modal dialog dims the area it blocks. Feedback dims the whole window. A press outside cancels, as Escape does. Use modal.js and the shared backdrop.',html:()=>'<button class="open" style="padding:0 12px;border-radius:6px;background:var(--composer,#fbf7ee);box-shadow:var(--raised-edge,0 0 0 1px #36240922)">Open dialog</button><dialog aria-labelledby="t"><div class="prompt"><h2 id="t">New project</h2><label>Name</label><input type="text" value="New project" aria-label="Name"><div class="actions"><button value="cancel">Cancel</button><button>Create</button></div></div></dialog>',
    setup:root=>{const d=root.querySelector('dialog');root.querySelector('.open').onclick=()=>{require('modal')(d);root.querySelector('input').select()};for(const b of d.querySelectorAll('button'))b.onclick=()=>d.close()}},
  {id:'readings',name:'Card with readings',note:'Opens over a value in the session line.',html:()=>'<div id="sessionInfo" style="display:block;margin:0"><span class="metrics" style="display:block;width:max-content;height:auto;margin:0"><span id="speedTip" style="display:block;position:static;padding:0"><small class="readings" style="font:inherit"><span>First token</span><b>1.2 s</b><span>Speed</span><b>84 t/s</b><span>Output</span><b>2,310 tokens</b></small></span></span></div>'},
  {id:'tip',name:'Tip',note:'Teaches a shorter way after the user took the long one three times. It stands in the window of the comment, at the pressed button or above the message field. The violet tint and the lamp are only for tips. The title is the gain, then comes what to do, then the result and the saved steps. Each key is a cap. In code: tips/card.js, and the texts in tips/catalogue.js.',html:()=>{
    const {tipHtml,goneHtml}=require('tips/card'),find=id=>require('tips/catalogue').find(id);
    return row(state('A tip','<div class="tip" style="max-width:330px">'+tipHtml(find('comment'),textIcon)+'</div>'),state('After Don’t show again','<div class="tip" style="max-width:330px">'+goneHtml()+'</div>'));
  }},
  {id:'tooltip',name:'Tooltip',status:'proposal',note:'The product uses the browser tooltip: slow and foreign. This one names the action and its key.',html:()=>row(state('Always shown here','<div class="ui-tip">Send <kbd>Enter</kbd></div>'),state('Hover or tab to it','<span class="ui-tip-anchor">'+button('Archive')+'<span class="ui-tip" role="tooltip">Archive the chat <kbd>Ctrl+W</kbd></span></span>'))},
  {id:'confirm',name:'Confirmation',status:'proposal',note:'Only for what cannot be undone. The button names the action.',html:()=>'<div class="ui-dialog" role="group" aria-label="Example"><h3>Delete “Website”?</h3><p>This deletes the chat and its 14 messages from this machine. You cannot undo this.</p><div class="ui-actions">'+button('Cancel')+button('Delete chat','danger')+'</div></div>'},
]);