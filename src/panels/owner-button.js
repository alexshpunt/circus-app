// The chat of a helper names the chat that asked for it, its owner. A press opens the owner. While the user talks with
// the helper, the owner hears nothing from it, and the second button gives it back.
exports.create=(button,back,toast)=>{
  const style=document.createElement('style');
  style.textContent=css;
  document.head.append(style);
  const projects=()=>window.demo.projects;
  let owner;
  button.onclick=()=>projects().select(owner);
  back.onclick=async()=>{
    back.disabled=true;
    try{await projects().giveBack();back.hidden=true;button.focus()}
    catch(error){toast(`${owner.name} did not get the helper: ${error.message}`)}
    finally{back.disabled=false}
  };
  return ()=>{
    owner=projects()?.ownerOf();
    button.hidden=!owner;
    back.hidden=!owner||!projects().isWithUser();
    const name=owner?`${projects().isRun()?'Routine':'Helper'} of ${owner.name}`:'';
    if(button.textContent!==name)button.textContent=button.title=name;
    back.title=back.hidden?'':`${owner.name} hears nothing from this helper while you talk with it. Give it back`;
  };
};
const css=`
/* The name of the chat keeps its room, so the name of the owner is cut first. */
:is(#ownerButton,#giveBack,#restoreChat) {height:32px;min-height:0;padding:0 10px;cursor:pointer;font:var(--font-body);color:var(--text);white-space:nowrap}
#ownerButton {flex:0 1 auto;min-width:0;max-width:40%;overflow:hidden;text-overflow:ellipsis}
:is(#giveBack,#restoreChat) {flex:none}
#giveBack:disabled {opacity:.5;cursor:default}
:is(#ownerButton,#giveBack,#restoreChat)[hidden] {display:none}
:is(#ownerButton,#giveBack,#restoreChat):focus-visible {outline:none}
:is(#ownerButton,#giveBack,#restoreChat):focus-visible::before {outline:2px solid var(--focus,var(--accent))}`;
