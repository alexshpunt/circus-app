// The button keeps its position and focus when its action changes. startCall: absent where no call is possible.
module.exports = function primaryAction(button, icon, startCall, begin) {
  button.onclick = () => {
    if (button.dataset.action === 'wave') startCall();
    else begin();
  };
  return function renderPrimary({hasVoice, hasDraft, activeRun, launching, unavailable, sendLabel}) {
    const action = launching || (activeRun && !hasDraft) ? 'stop' : hasDraft || !startCall || !hasVoice ? 'send' : 'wave';
    if (button.dataset.action !== action) {
      button.dataset.action = action;
      button.innerHTML = icon(action);
    }
    button.title = action === 'wave' ? 'Voice conversation' :
      action === 'stop' ? 'Stop (Esc)' : sendLabel;
    button.setAttribute('aria-label', button.title);
    button.disabled = !launching && unavailable || action === 'send' && !hasDraft;
  };
};
