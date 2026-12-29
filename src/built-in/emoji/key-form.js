// The key of the user for KLIPY: the question in the popup and the page in Settings. A key is tried before it is saved.
// The agents of this computer use it too.
const KEY_PAGE = 'https://docs.klipy.com/getting-started';

/** service: gifs.js or samples.js. problem: why the form asks. canRemove: with a button for the saved key. saved(): after a new key. */
module.exports = function createKeyForm({service,problem = '',canRemove = false,saved = () => {}}) {
  const form = Object.assign(document.createElement('form'),{className:'gif-key',noValidate:true});
  form.innerHTML = `<p>GIFs come from KLIPY. It needs a free key of your own.
      <a href="${KEY_PAGE}" target="_blank" rel="noopener noreferrer">Get a key</a></p>
    <label class="settings-field"><span>Key</span><input type="password" autocomplete="off" spellcheck="false"></label>
    <p class="settings-error" role="alert"></p>
    <div class="settings-actions"><small>The key stays on this computer.</small>
      <button type="button" class="minibtn" title="Forget the key">Remove</button><button class="mainbtn" title="Try the key and save it">Save</button></div>`;
  const field = form.querySelector('input'),error = form.querySelector('.settings-error');
  const [remove,save] = form.querySelectorAll('button');

  async function paint() {
    const hasKey = await service.hasKey().catch(reason => {error.textContent = reason.message});
    field.placeholder = hasKey ? 'Saved. Type a new one to replace it.' : '';
    remove.hidden = !canRemove || !hasKey;
  }
  function wait(isWaiting) {
    remove.disabled = save.disabled = field.readOnly = isWaiting;
    save.textContent = isWaiting ? 'Checking…' : 'Save';
  }
  form.onsubmit = async event => {
    event.preventDefault();
    if (save.disabled) return;
    const key = field.value.trim();
    error.textContent = key ? '' : 'Paste the key.';
    if (!key) return field.focus();
    wait(true);
    try {
      await service.saveKey(key);
      field.value = '';
      paint();
      saved();
    } catch (reason) {
      error.textContent = reason.message;
    }
    wait(false);
    // The disabled button lost the focus. A form that is gone does not take it.
    field.focus();
  };
  form.oninput = () => {error.textContent = ''};
  remove.onclick = async () => {
    error.textContent = '';
    try {
      await service.forgetKey();
      field.value = '';
      await paint();
    } catch (reason) {
      error.textContent = reason.message;
    }
    field.focus();
  };
  error.textContent = problem;
  remove.hidden = true;
  paint();
  return {form,paint};
};
