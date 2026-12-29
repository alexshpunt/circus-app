// A session that is open in a terminal: the user decides at the button before two programs write into it.

/** yes(), no(): what the answers do. A press outside is a no that leaves the focus where the user put it. */
module.exports = function askFirst({session,anchor,yes,no}) {
  const box = document.createElement('div');
  box.className = 'pop show session-question';
  // A press on the text keeps the focus in the question.
  box.tabIndex = -1;
  box.setAttribute('role','dialog');
  box.setAttribute('aria-label','The session is open in a terminal');
  box.innerHTML = `<p><b></b> is open in the terminal <span></span>. If you write in both places, the conversation splits into two branches.</p>
    <div><button class="minibtn" data-yes title="Open the session here too">Open Anyway</button><button class="minibtn" data-no title="Cancel (Esc)">Cancel</button></div>`;
  box.querySelector('b').textContent = session.title;
  box.querySelector('span').textContent = session.terminal;
  document.body.append(box);
  const at = anchor.getBoundingClientRect(),below = at.bottom + 4,height = box.offsetHeight;
  box.style.left = Math.max(8,Math.min(at.left,innerWidth - box.offsetWidth - 8)) + 'px';
  box.style.top = (below + height < innerHeight - 8 ? below : Math.max(8,at.top - 4 - height)) + 'px';

  function close(answer) {
    if (!box.isConnected) return;
    box.onfocusout = null;
    box.remove();
    answer?.();
  }
  box.querySelector('[data-yes]').onclick = () => close(yes);
  box.querySelector('[data-no]').onclick = () => close(no);
  box.onfocusout = ({relatedTarget}) => {if (!box.contains(relatedTarget)) close()};
  box.onkeydown = event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    close(no);
  };
  box.querySelector('[data-no]').focus();
};
