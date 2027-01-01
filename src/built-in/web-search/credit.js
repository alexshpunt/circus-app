// What is left at the services, below their names. The page asks when the user opens it, but not each time it is painted.
const FRESH_MS = 10_000;

module.exports = function createCredit({esc}, {changed}) {
  let told,asked = 0,until = 0;
  return {
    /** read(): resolves with the JSON of `circus search-services credit`. isNew: a key can be another one now. */
    async load(read, {isNew = false} = {}) {
      if (!isNew && Date.now() < until) return;
      until = Date.now() + FRESH_MS;
      const turn = ++asked,next = await read().catch(error => ({problem:error.message}));
      if (turn !== asked) return;
      told = next;
      changed();
    },
    draw({id,isReady}) {
      if (!isReady) return '';
      if (told?.problem) return `<p class="facts credit-problem">${esc(told.problem)}</p>`;
      const credit = told?.services.find(one => one.id === id);
      if (!credit) return '<p class="facts">Asking for the credit…</p>';
      return `<p class="facts${credit.problem ? ' credit-problem' : ''}">${esc(credit.text)} <a href="${esc(credit.page)}" target="_blank" rel="noopener noreferrer">Open billing</a></p>`;
    }
  };
};
