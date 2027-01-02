// The form for a decision model of the user: each one that speaks a known protocol, also on the own computer.
const {create} = require('memory/dom');
const pickValue = require('settings/pick');

const PROTOCOLS = [
  {id:'systemone',name:'System One',desc:'Jev and most services, gateways and local servers'},
  {id:'openai',name:'OpenAI Decisions',desc:'OpenAI and Azure'},
  {id:'google',name:'Google Decisions',desc:'Gemini Decision'}
];
const FIELDS = [['name','Name','Judge of the team'],['about','Description','Optional'],['address','Address','https://api.example.com/v1'],['model','Model','judge-1']];

/**
 * save(draft): saves and chooses the model. Resolves with {id, problem}, where problem tells why a saved model stays unused, and rejects when Circus Core refuses the model.
 * remove(id), close(): the user left the form.
 */
module.exports = function createModelForm({esc,Pop,save,remove,close}) {
  const box = create('form',{className:'model-form',noValidate:true,hidden:true});
  // id: the model that is changed. A new one has none until Circus Core saved it.
  let id,protocol;
  const find = query => box.querySelector(query),say = text => {find('.settings-error').textContent = text};
  const draw = () => {
    const nameOf = id => PROTOCOLS.find(protocol => protocol.id === id).name;
    find('.settings-pick').innerHTML = pickValue(nameOf(protocol),PROTOCOLS.map(({name}) => name));
  };
  function hide() {
    box.hidden = true;
    // What the user typed does not stay in the page.
    box.replaceChildren();
  }
  function leave() {
    hide();
    close();
  }
  function open(model) {
    const own = model?.own ?? {};
    [id,protocol] = [model?.id,own.protocol ?? 'systemone'];
    const field = ([name,label,placeholder]) => `<label class="settings-field"><span>${label}</span><input name="${name}" autocomplete="off" spellcheck="false" placeholder="${placeholder}" value="${esc(own[name] ?? '')}"></label>`;
    box.innerHTML = `${FIELDS.map(field).join('')}
      <div class="settings-field"><span id="modelProtocol">Protocol</span><div><button type="button" class="minibtn settings-pick" aria-labelledby="modelProtocol" title="How the service wants a question"></button></div></div>
      <label class="settings-field"><span>Key</span><input name="key" type="password" autocomplete="off" spellcheck="false" placeholder="${own.hasKey ? 'Saved. Type a new one to replace it.' : 'Empty for a server without a key'}"></label>
      <p class="facts">The key stays on this computer. Circus first tries the model with invented records.</p>
      <p class="settings-error" role="alert"></p>
      <div class="settings-actions">${id ? '<button type="button" class="minibtn" data-remove title="Remove the model and its key">Remove</button>' : ''}<button type="button" class="minibtn" data-cancel title="Leave without a change">Cancel</button><button class="mainbtn" title="Try the model and save it">Save</button></div>`;
    draw();
    box.hidden = false;
    find('input').focus();
  }
  /** Runs while nothing in the form can change. Resolves to whether the form is still there. */
  async function busy(run) {
    const controls = [...box.querySelectorAll('button,input')],button = find('.mainbtn');
    say('');
    controls.forEach(control => {control.disabled = true});
    button.textContent = 'Checking…';
    try {
      await run();
    } catch (error) {
      if (box.contains(button)) say(error.message);
    }
    controls.forEach(control => {control.disabled = false});
    button.textContent = 'Save';
  }
  box.onsubmit = event => {
    event.preventDefault();
    if (find('.mainbtn').disabled) return;
    const draft = Object.fromEntries([...box.querySelectorAll('input')].map(({name,value}) => [name,value.trim()]));
    const empty = ['name','address','model'].find(name => !draft[name]);
    if (empty) {
      say('Fill in the name, the address and the model.');
      return find(`[name=${empty}]`).focus();
    }
    const {key,...rest} = draft,button = find('.mainbtn');
    return busy(async () => {
      const saved = await save({...rest,protocol,...id && {id},...key && {key}});
      // The page shows why it does not pick well, and the next try must not make a second one.
      id = saved.id;
      if (!box.contains(button)) return;
      if (saved.problem) say(saved.problem);
      else leave();
    });
  };
  box.onclick = ({target}) => {
    if (target.closest('[data-cancel]')) return leave();
    if (target.closest('[data-remove]')) return busy(async () => {
      await remove(id);
      leave();
    });
    const pick = target.closest('.settings-pick');
    if (pick) Pop.open({anchor:pick,width:260,onPick:item => item.run(),items:PROTOCOLS.map(({id,name,desc}) => ({name,desc,current:id === protocol,run:() => {
      protocol = id;
      draw();
    }}))});
  };
  // The form unfolds in the page, so Escape closes it and not the settings.
  box.onkeydown = event => {
    // No state: Escape only closes the form.
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    leave();
  };
  return {box,open,hide};
};
