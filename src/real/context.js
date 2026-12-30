// What fills the context of a real chat. The report has the text of the whole conversation, so the page asks for it only
// while the user looks at it, and again when the agent told another total.

/**
 * read: asks the host for the report. usage: what the agent told last about the total, an object of its own each time.
 * changed: a report came.
 */
module.exports = function createContext({read,usage,changed}) {
  // The report, and the total that the page asked with.
  let report,asked,isReading = false;
  async function load() {
    asked = usage();
    isReading = true;
    try {
      // The host answers with null for an agent that tells only the total.
      report = await read() ?? undefined;
    } catch {
      // An older host does not know the question, and an agent can exit. The total is there without the parts.
      report = undefined;
    }
    isReading = false;
    changed();
  }
  return {
    /** Returns {report, isReading}. isShown: the user looks at the parts. */
    now(isShown) {
      if (isShown && !isReading && asked !== usage()) load();
      // The last report stays on the screen until the next one is there.
      return {report:isShown || asked === usage() ? report : undefined,isReading};
    }
  };
};
