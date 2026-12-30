// What a new chat shows in place of the message field while no agent is on the computer, because nobody could answer.
/** place: the hint comes before it and hides it. open(): goes to Settings → Agents. */
module.exports = function createSetupHint({source,place,open}) {
  const box = document.createElement('section');
  box.className = 'setup-hint';
  box.innerHTML = `<b>There is no agent on this computer yet</b><p>A chat needs an agent, such as Claude Code or Codex. Circus can install one for you.</p>
    <button type="button" class="mainbtn" title="Open Settings → Agents">Install an agent</button>`;
  box.querySelector('button').onclick = open;
  place.before(box);
  return {paint(isHome) {
    const isNeeded = isHome && source.search() === 'done' && !source.list().some(({step}) => step === 'ready');
    box.hidden = !isNeeded;
    document.body.classList.toggle('without-agent',isNeeded);
  }};
};
