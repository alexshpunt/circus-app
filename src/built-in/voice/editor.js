// The form of one service: its key, its model and, for an own server, its address. The key goes to the app and never comes back.
const field = (name, label, control, hint = '') => `<label class="settings-field"><span>${label}</span>${control}
  ${hint && `<small>${hint}</small>`}<span class="settings-error" role="alert" data-error="${name}"></span></label>`;
const input = (name, more = '') => `<input name="${name}" autocomplete="off" spellcheck="false" ${more}>`;
const describe = ({name,hour}) => `${name}${hour ? ` · $${hour.toFixed(2)} an hour` : ''}`;

module.exports = function createEditor({transcription,kit}, {leave}) {
  const {menu,pickValue,esc} = kit,form = document.createElement('form');
  form.noValidate = true;
  let service,model;

  function draw() {
    const {name,models,isReady,address,keyPage} = service,isServer = !models;
    form.innerHTML = `<h3>${esc(name)}</h3>
      ${isServer ? field('address','Address',input('address','inputmode="url" placeholder="http://localhost:4000/v1"'),
    'A server with the interface of OpenAI for transcripts, such as LiteLLM, Speaches or LocalAI.') : ''}
      ${field('key',isServer ? 'Key, if the server needs one' : 'Key',input('key',`type="password" placeholder="${isReady ? 'Saved. Type a new one to replace it.' : ''}"`),
    `${keyPage ? `You get it at ${esc(keyPage)}. ` : ''}Encrypted on this computer. Agents never see it.`)}
      ${isServer ? field('model','Model',input('model','placeholder="whisper-1"')) :
    `<div class="settings-row"><span id="voiceModel">Model</span><div><button type="button" class="minibtn settings-pick" aria-labelledby="voiceModel" title="Model"></button></div></div>`}
      <p class="settings-error" role="alert" data-error="save"></p>
      <div class="settings-actions"><button type="button" class="minibtn" data-do="cancel" title="Leave without a change">Cancel</button>
        <button class="mainbtn" title="Check the connection and save it">Save</button></div>`;
    if (isServer) {
      form.elements.address.value = address ?? '';
      form.elements.model.value = model ?? '';
    } else drawModel();
  }
  function drawModel() {
    form.querySelector('.settings-pick').innerHTML = pickValue(esc(service.models.find(({id}) => id === model).name),service.models.map(({name}) => esc(name)));
  }
  const say = (place, text) => {form.querySelector(`[data-error=${place}]`).textContent = text};

  /** Returns the field with the first mistake. */
  function findMistake() {
    const {address,key,model:named} = form.elements;
    if (address) {
      say('address',/^https?:\/\/\S+$/i.test(address.value.trim()) ? '' : 'Write the address with http:// or https://.');
      say('model',named.value.trim() ? '' : 'Name the model of the server.');
    } else say('key',key.value.trim() || service.isReady ? '' : 'Paste the key.');
    return [address,key,named].find(place => place && form.querySelector(`[data-error=${place.name}]`).textContent);
  }
  form.onsubmit = async event => {
    event.preventDefault();
    const mistake = findMistake();
    if (mistake) return mistake.focus();
    const {address,key,model:named} = form.elements,own = service,save = form.querySelector('.mainbtn');
    say('save','');
    save.disabled = true;
    save.textContent = 'Checking…';
    try {
      await transcription.save({id:own.id,key:key.value.trim() || undefined,model:named?.value.trim() ?? model,address:address?.value.trim()});
      if (service === own) close();
    } catch (error) {
      if (service !== own) return;
      say('save',error.message);
      save.disabled = false;
      save.textContent = 'Save';
    }
  };
  form.oninput = ({target}) => {
    say(target.name,'');
    say('save','');
  };
  form.onclick = ({target}) => {
    if (target.closest('[data-do=cancel]')) return close();
    const anchor = target.closest('.settings-pick');
    if (anchor) menu({anchor,width:320,items:service.models.map(item => ({name:describe(item),current:item.id === model,id:item.id})),onPick({id}) {
      model = id;
      drawModel();
    }});
  };
  // What the user typed, also a key, does not stay in the page.
  function close() {
    service = undefined;
    form.replaceChildren();
    leave();
  }
  return {
    form,
    open(chosen) {
      service = chosen;
      model = chosen.model ?? chosen.models?.[0].id;
      draw();
      form.querySelector('input').focus();
    }
  };
};
