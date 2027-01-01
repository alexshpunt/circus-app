// What the services tell about the money of the user, below their names on both pages. The page asks when the user opens it.
// Other settings paint the page again too, and a service must not get a request each time.
const FRESH_MS = 10_000;

module.exports = function createCredit({esc}, {changed}) {
  let told,asked = 0,until = 0;
  return {
    /**
     * read(): resolves with the JSON of `circus voice credit`. A failure stands in the row, and the page works on.
     * isNew: a key can be another one now.
     */
    async load(read, {isNew = false} = {}) {
      if (!isNew && Date.now() < until) return;
      until = Date.now() + FRESH_MS;
      const turn = ++asked;
      const next = await read().catch(error => ({problem:error.message}));
      if (turn !== asked) return;
      told = next;
      changed();
    },
    /** The line of one service, or nothing for one without an account. */
    draw({id,isReady}) {
      if (!isReady || id === 'server') return '';
      if (!told) return '<p class="facts">Asking for the credit…</p>';
      if (told.problem) return `<p class="facts credit-problem">${esc(told.problem)}</p>`;
      const credit = told.services.find(one => one.id === id);
      return credit ? `<p class="facts${credit.problem ? ' credit-problem' : ''}">${esc(credit.text)} <a href="${esc(credit.page)}" target="_blank" rel="noopener noreferrer">Open billing</a></p>` : '';
    }
  };
};
