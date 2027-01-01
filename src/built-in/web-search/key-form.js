// The form for the key of one service. The key goes to the core, which tries it before it saves it, and never comes back.

/** save(id, key): fails with the reason. leave(): the form is empty again. */
module.exports = function createKeyForm({esc}, {save,leave}) {
  const box = Object.assign(document.createElement('form'),{noValidate:true,hidden:true});
  let service;
  const say = text => {box.querySelector('.settings-error').textContent = text};

  // What the user typed does not stay in the page.
  function close() {
    service = undefined;
    box.replaceChildren();
    leave();
  }
  box.onsubmit = async event => {
    event.preventDefault();
    const field = box.querySelector('input'),button = box.querySelector('.mainbtn'),key = field.value.trim(),own = service;
    if (button.disabled) return;
    if (!key && own.isReady) return close();
    say(key ? '' : 'Paste the key.');
    if (!key) return field.focus();
    button.disabled = field.readOnly = true;
    button.textContent = 'Checking…';
    try {
      await save(own.id,key);
      if (service === own) close();
    } catch (error) {
      if (service !== own) return;
      say(error.message);
      button.disabled = field.readOnly = false;
      button.textContent = 'Save';
      field.focus();
    }
  };
  box.oninput = () => say('');
  box.onclick = ({target}) => {if (target.closest('[data-do=cancel]')) close()};
  // The form unfolds in the page, so Escape closes it and not the settings.
  box.onkeydown = event => {
    // No state: Escape only closes the form.
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    close();
  };
  return {
    box,close,
    open(chosen) {
      service = {...chosen};
      const {name,keyPage,isReady} = service;
      box.innerHTML = `<label class="settings-field"><span>Key for ${esc(name)}</span><input type="password" autocomplete="off" spellcheck="false" placeholder="${isReady ? 'Saved. Type a new one to replace it.' : ''}"></label>
        <p class="facts"><a href="${esc(keyPage)}" target="_blank" rel="noopener noreferrer">Get a key</a> · Encrypted on this computer.</p>
        <p class="settings-error" role="alert"></p>
        <div class="settings-actions"><button type="button" class="minibtn" data-do="cancel" title="Leave without a change">Cancel</button>
          <button class="mainbtn" title="Try the key and save it">Save</button></div>`;
      box.querySelector('input').focus();
    }
  };
};
