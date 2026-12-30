// The output of all installations, one place for all agents: each run has its command and its output. The last line takes the
// answer to a question of the installer. It is no terminal, because one log holds the runs of several terminals.
const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;');

/** source: see setup-source.js. isNear(id): the user is at the row of this agent, so a question can take the keyboard. */
module.exports = function createSetupLog({source,isNear,asked = () => {}}) {
  const box = document.createElement('div');
  box.className = 'setup-log';
  box.tabIndex = 0;
  box.setAttribute('role','log');
  box.setAttribute('aria-label','Output of the installers');
  let shown = '',question,typed = '';
  const runHtml = ({id,agent,name,command,lines,error,question}) => `<section data-run="${agent}"><h4>${esc(name)}</h4>
    <pre><b>${esc(command)}</b>\n${lines.map(line => line === error ? `<span class="failed">${esc(line)}</span>` : esc(line)).join('\n')}</pre>
    ${question ? `<label class="setup-question"><span>${esc(question)}</span><input data-answer="${id}" aria-label="Answer to the installer of ${esc(name)}" autocomplete="off" spellcheck="false"><small>Type the answer and press Enter.</small></label>` : ''}</section>`;
  const isAtEnd = () => box.scrollTop + box.clientHeight >= box.scrollHeight - 4;

  function paint() {
    const runs = source.runs(),html = runs.map(runHtml).join('') || '<p>The output comes here when Circus Core is ready.</p>';
    box.classList.toggle('open',runs.length > 0 || source.list().some(({step}) => step === 'waits'));
    box.inert = !box.classList.contains('open');
    if (html === shown) return;
    const follows = !shown || isAtEnd(),{scrollTop} = box,had = box.contains(document.activeElement) && document.activeElement !== box;
    const now = runs.find(run => run.question),isNew = now && question !== now.id;
    if (isNew) typed = '';
    question = now?.id;
    // The row knows if the user is there before the log takes the focus.
    const takes = had || isNew && isNear(now.agent);
    box.innerHTML = shown = html;
    box.scrollTop = follows || isNew ? box.scrollHeight : scrollTop;
    const field = box.querySelector('input');
    if (field) field.value = typed;
    if (takes) (field ?? box).focus({preventScroll:true});
    if (isNew) asked();
  }
  box.oninput = ({target}) => { typed = target.value; };
  box.onkeydown = event => {
    if (!event.target.matches('input') || event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    const run = source.runs().find(run => run.id === Number(event.target.dataset.answer));
    source.answer(run.agent,typed || 'Y');
  };
  // While the log gets its height, its end stays in sight.
  new ResizeObserver(() => { if (!shown || box.follows !== false) box.scrollTop = box.scrollHeight; }).observe(box);
  box.onscroll = () => { box.follows = isAtEnd(); };
  return {box,paint,
    /** Goes to the last output of this agent. */
    show(id) {
      const run = [...box.querySelectorAll(`[data-run="${id}"]`)].at(-1);
      if (run) box.scrollTop = run.offsetTop;
    }};
};
