// Where a chat comes from, before its name, or after the tabs of a group: the chat that asked for this helper, the clown of this routine or the chat that
// this one is a copy of. A press opens it. While the user talks with a helper, its owner hears nothing from it, and the
// second button gives it back.
const {createBreadcrumbs} = require('breadcrumbs');
/** place: where the names stand, before that of the chat. */
exports.create=({place,back,header,name,Pop,toast})=>{
  const style=document.createElement('style');
  style.textContent=css;
  document.head.append(style);
  const projects=()=>window.demo.projects,crumbs=createBreadcrumbs({Pop,leads:true});
  crumbs.element.id='chatOrigin';
  crumbs.show([]);
  place.replaceWith(crumbs.element);
  back.onclick=async()=>{
    const owner=projects().ownerOf();
    back.disabled=true;
    try{await projects().giveBack();back.hidden=true;[...crumbs.element.querySelectorAll('button:not([hidden])')].at(-1)?.focus()}
    catch(error){toast(`${owner.name} did not get the helper: ${error.message}`)}
    finally{back.disabled=false}
  };
  const observer=new ResizeObserver(()=>crumbs.fit());
  for(const element of [header,name])observer.observe(element);
  return ()=>{
    const owner=projects()?.ownerOf(),origins=projects()?.origins()??[];
    crumbs.show(origins.map(({chat,icon,isCopied,open},at)=>{
      const isNext=at===origins.length-1;
      return {name:chat.name,icon,open,copy:isCopied?'Copy of '+chat.name:'',
        title:`Open ${chat.name}${!isNext?'':isCopied?', the source of this copy':projects().isRun()?', the clown of this routine':', the owner of this helper'}`};
    }));
    crumbs.fit();
    back.hidden=!owner||!projects().isWithUser();
    back.title=back.hidden?'':`${owner.name} hears nothing from this helper while you talk with it. Give it back`;
  };
};
const css=`
/* The name of the chat keeps its room, so the names before it are cut first. */
#chatOrigin {flex-shrink:1000;margin-left:-5px}
#chatOrigin.is-folded {flex-shrink:0}
#chatOrigin:not([hidden])+#paneTitle {margin-left:-2px}
.tabbed #chatOrigin:not([hidden])+#paneTitle {flex:1 1 var(--chats-width,0)}
/* Several tabs stay in place when another one of them comes to the front, so the names stand after them. */
.several-chats #chatOrigin {margin:0}
.several-chats #chatOrigin:not([hidden])+#paneTitle {order:-1;margin-left:-7px}
.several-chats #chatOrigin>span:last-child:not(.is-copy) {display:none}
:is(#giveBack,#restoreChat) {flex:none;height:32px;min-height:0;padding:0 10px;cursor:pointer;font:var(--font-body);color:var(--text);white-space:nowrap}
#giveBack:disabled {opacity:.5;cursor:default}
:is(#giveBack,#restoreChat)[hidden] {display:none}
:is(#giveBack,#restoreChat):focus-visible {outline:none}
:is(#giveBack,#restoreChat):focus-visible::before {outline:2px solid var(--focus,var(--accent))}`;
