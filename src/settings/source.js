// Where the settings are. They belong to the machine, so the agent host keeps them. Without a host the
// chats of the page share a sample with the same functions.
const SAMPLE_PROMPT = `Write one short line about the finished work below, as the heading of its steps.
Say what came out of it, not how it was done. Use the language of the user.`;

function createSample() {
  const small = model => ({model,effort:'low',prompt:null});
  const agents = {pi:small('gpt-6-luna'),claude:small('claude-haiku-5-5'),codex:small('gpt-6.2-sol')};
  const watchers = new Set();
  const profiles = [
    {name:'Coder',description:'Writes or changes code by a clear task.',agent:'pi',model:'gpt-6.2-sol',effort:'high',
      fallback:{agent:'claude',model:'claude-sonnet-5-5',effort:'medium'},instructions:'Run the tests that your change can break before you stop.'},
    {name:'Scout',description:'Finds something in the code and answers with files and lines. Changes nothing.',agent:'pi',model:'gpt-6-luna',effort:'low'},
    {name:'Reviewer',description:'Looks for mistakes in a finished change.',agent:'claude',model:'claude-opus-5-5',effort:'medium'}
  ];
  let settings = {summaries:{enabled:true,prompt:null,part_size:10,agents},profiles,provider_limits:true,memory_model:'typesafe',memory_recall:true,codemode_agents:['claude'],agents_read:'all',personal_memory_without_project:true,agent_options:{}};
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
