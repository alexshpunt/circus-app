// A dialog that asks for one thing, with the look of dialog-styles.js: in the sidebar and in the window around the chats.

const openModal = require('modal');

/** Returns show(title,body,submit). A button with the value "cancel" closes the dialog, any other one submits, but not the tools of a field. */
module.exports = dialog => function show(title, body, submit) {
  dialog.innerHTML = `<div class="prompt"><h2 id="heading"></h2>${body}</div>`;
  dialog.querySelector('h2').textContent = title;
  dialog.onclick = event => {
    const button = event.target.closest('button');
    if (!button || button.closest('.draft-shell')) return;
    if (button.value === 'cancel') return dialog.close();
    submit(button.value);
  };
  dialog.onkeydown = event => {
    // A field with a meaning of its own for Enter, such as a search, prevents the default.
    if (event.key === 'Enter' && !event.defaultPrevented && event.target.matches('input') && !event.isComposing) {
      event.preventDefault();
      submit();
    }
  };
  openModal(dialog);
  dialog.scrollTop = 0;
};
