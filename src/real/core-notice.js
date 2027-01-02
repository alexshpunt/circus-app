// The line below the chat that Circus Core was not updated, or that the server of a page in the browser is gone.

/**
 * agents: the connections of the page. line: the element of the line. status(text, buttons) writes into it.
 * isShown(): this chat can show it. Returns a function that brings the line up to date.
 */
module.exports = function createCoreNotice({agents,line,status,isShown}) {
  let shown;
  // The line also has what the chat itself says, and that comes first.
  const isOwn = () => shown !== undefined && line.firstChild?.data === shown;
  return () => {
    if (!isShown()) return;
    const gone = agents.gone(),problem = agents.updateProblem();
    if (gone) status(shown = gone);
    else if (problem) {
      const text = `Circus Core was not updated: ${problem}. The chats work with the older version, and Circus tries again by itself.`;
      if (!line.hidden && (!isOwn() || text === shown)) return;
      shown = text;
      status(text,[['Try again',agents.updateCore]]);
    } else if (isOwn()) status('');
  };
};
