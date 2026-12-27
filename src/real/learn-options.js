// The list of models comes with a session. This one closes again: an agent that waits for a first message
// takes 200 MB, also after the window closes.
module.exports = async function learnOptions(link, harness, cwd, onLearned = () => {}) {
  const {sessionId} = await link.request(harness,'session/new',{cwd,mcpServers:[]});
  onLearned();
  await link.request(harness,'session/close',{sessionId});
};
