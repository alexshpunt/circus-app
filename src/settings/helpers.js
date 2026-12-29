// Settings → Helpers: how a folded chat in the sidebar shows the helpers that its agent started.
const pickValue = require('settings/pick');
const LOOKS = {
  line:{name:'Second line',about:'The icons of the helpers stand under the name of the chat. A press on an icon opens its helper.'},
  stack:{name:'Stack of cards',about:'The helpers lie under the card of the chat. The edge of one that needs you is lit, and a press on an edge shows all of them.'}
};

/** sidebar: gives the sidebar of the window, which has the choice for all windows. */
module.exports = function createHelperSettings({sidebar,Pop}) {
  const box = document.createElement('div');
  box.innerHTML = `<h2>Helpers</h2>
    <div class="settings-row"><span id="helperLook">Folded chat</span><div><button type="button" class="minibtn settings-pick" aria-labelledby="helperLook" title="How a folded chat shows its helpers"></button></div></div>
    <p></p>`;
  const button = box.querySelector('button');
  function paint() {
    const {name,about} = LOOKS[sidebar().helperLook()];
    button.innerHTML = pickValue(name,Object.values(LOOKS).map(look => look.name));
    box.querySelector('p').textContent = about;
  }
  button.onclick = () => {
    const now = sidebar().helperLook();
    Pop.open({anchor:button,width:180,items:Object.entries(LOOKS).map(([value,{name}]) => ({name,value,current:value === now,check:value === now})),
      onPick({value}) {
        sidebar().setHelperLook(value);
        paint();
      }});
  };
  return {id:'helpers',group:'Sidebar',name:'Helpers',icon:'Agents',box,paint};
};
