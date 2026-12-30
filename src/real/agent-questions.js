// The questions of the pages to an agent on this computer, such as for its login. A restart of the agent host loses the
// answer, so the question goes to the new host again. An agent that says nothing does not leave the page waiting.
const LIMIT = 30000,TRIES = 3;

/** tell(): something changed. */
module.exports = function createQuestions(tell) {
  // By agent: {step: 'asks', 'failed' or 'answered', reason}.
  const known = new Map();
  function change(id, asked, step, reason) {
    Object.assign(asked,{step,reason});
    if (known.get(id) === asked) tell();
  }
  return {
    of:id => known.get(id) ?? {},
    /** ask(): sends the question. Resolves with the answer, or with nothing after a failure or when the question is out already. */
    async ask(id, ask) {
      if (known.get(id)?.step === 'asks') return;
      const asked = {};
      known.set(id,asked);
      change(id,asked,'asks');
      // A late answer still counts.
      const timer = setTimeout(() => change(id,asked,'failed',`It said nothing for ${LIMIT / 1000} seconds.`),LIMIT);
      try {
        for (let tries = 1;; tries++) {
          try {
            const answer = await ask();
            change(id,asked,'answered');
            return answer;
          } catch (error) {
            if (!error.isRestart || tries === TRIES) throw error;
          }
        }
      } catch (error) {
        console.warn(`${id} does not answer:`,error);
        change(id,asked,'failed',error.message);
      } finally {
        clearTimeout(timer);
      }
    }
  };
};
