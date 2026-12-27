// Where the settings are. They belong to the machine, so the agent host keeps them. Without a host the
// chats of the page share a sample with the same functions.
const SAMPLE_PROMPT = `Write one short line about the finished work below, as the heading of its steps.
Say what came out of it, not how it was done. Use the language of the user.`;

function createSample() {
  const small = model => ({model,effort:'low',prompt:null});
  const agents = {pi:small('gpt-6-luna'),claude:small('claude-haiku-5-5'),codex:small('gpt-6.2-sol')};
  const watchers = new Set();
  let settings = {summaries:{enabled:true,prompt:null,part_size:10,agents}};
  return {
    settings:() => settings,
    defaultPrompt:() => SAMPLE_PROMPT,
    async changeSettings(changed) {
      settings = changed;
      for (const watcher of watchers) watcher();
    },
    watch(watcher) {
      watchers.add(watcher);
      return () => watchers.delete(watcher);
    }
  };
}

module.exports = host => host.agents ?? (host.sampleSettings ??= createSample());
