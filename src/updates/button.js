// The button in the caption of the window while an update is ready, and the question before an update that loses something.
const arrow = require('themes/glyphs').withGlyph('<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 12.5v-9M4 7.5l4-4 4 4"/></svg>','up');

/**
 * caption: the title bar. root: holds the question. resized: the button takes more or less room of the caption.
 * focusChat: takes the focus when the question closes.
 */
module.exports = function createUpdateButton({caption,root,updates,resized,focusChat}) {
  const button = document.createElement('button');
  button.id = 'updateButton';
  button.hidden = true;
  button.innerHTML = arrow+'<span></span>';
  button.onclick = () => updates.install();
  caption.querySelector('.window-controls').prepend(button);
  const label = button.querySelector('span');

  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby','heading');
  dialog.onclose = () => {
    // A changed list can open the same dialog before the previous close event arrives.
    if (dialog.open) return;
    if (updates.state().losses) updates.keepRunning();
    // The browser returns the focus to a chat, but not to the button of the caption, which is disabled at this moment.
    if (dialog.ownerDocument.activeElement.tagName !== 'IFRAME') focusChat();
  };
  root.append(dialog);
  const show = require('prompt-dialog')(dialog);

  function ask({ready,losses}) {
    const words = ready.isPage
      ? ['Update Circus now?','A new version of the interface is ready. If you update now:','Update']
      : ['Restart Circus now?',`Version ${ready.version} is ready. If you restart now:`,'Restart'];
    show(words[0],`<p>${words[1]}</p><ul></ul>
      <div class="actions"><button type="button" value="cancel">Not now</button><button>${words[2]}</button></div>`,() => {
      updates.install(true);
      dialog.close();
    });
    for (const loss of losses) dialog.querySelector('ul').append(Object.assign(document.createElement('li'),{textContent:loss}));
  }
  function paint() {
    const {ready,restarting,losses} = updates.state() ?? {},hidden = !ready;
    label.textContent = !restarting ? 'Update' : ready?.isPage ? 'Updating…' : 'Restarting…';
    button.disabled = !!restarting;
    button.title = !ready ? '' : ready.isPage ? 'Load the new interface. The agents work on.' : `Restart Circus with version ${ready.version}`;
    button.setAttribute('aria-label',button.title);
    if (losses && ready && !dialog.open) ask({ready,losses});
    if (hidden !== button.hidden || !hidden) {
      button.hidden = hidden;
      resized();
    }
  }
  updates.watch(paint);
  paint();
  return {
    // How much of the caption the headers below must leave free. A narrow window shows only the icon.
    room(narrow) {
      button.classList.toggle('icon-button',narrow);
      return button.offsetWidth;
    }
  };
};
module.exports.css = `
#titlebar #updateButton[hidden] {display:none}
#titlebar #updateButton {--raised-fill:color-mix(in srgb,var(--accent) 20%,transparent);--raised-hover:color-mix(in srgb,var(--accent) 34%,transparent);cursor:pointer;color:var(--text)}
#titlebar #updateButton:is(:hover,:active) {background:none}
#titlebar #updateButton:not(.icon-button) {display:flex;align-items:center;gap:6px;height:32px;padding:var(--named-padding);font:var(--font-body);font-weight:var(--strong,600);white-space:nowrap}
#titlebar #updateButton[hidden]:not(.icon-button) {display:none}
#titlebar #updateButton.icon-button span {display:none}
#updateButton svg {flex:none;width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
#updateButton:disabled {cursor:default;opacity:.7}
#updateButton:focus-visible {outline:none}
#updateButton:focus-visible::before {outline:1px solid var(--focus,var(--accent))}
`;
