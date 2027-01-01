// Invented providers of Pi and OpenCode and their logins, for the prototype. The questions of a login are those that the two
// agents ask: a page in the browser, a code of a device, a key, a choice and a text.
const PI = [
  ['anthropic','Anthropic',['browser','key']],['openai','OpenAI',['browser','key']],['github-copilot','GitHub Copilot',['browser']],
  ['openrouter','OpenRouter',['browser','key']],['xai','xAI',['browser','key']],['kimi-coding','Kimi For Coding',['browser','key']],
  ['amazon-bedrock','Amazon Bedrock',['key']],['azure','Azure',['key']],['cerebras','Cerebras',['key']],['deepseek','DeepSeek',['key']],
  ['fireworks','Fireworks',['key']],['google','Google',['key']],['groq','Groq',['key']],['huggingface','Hugging Face',['key']],
  ['minimax','MiniMax',['key']],['mistral','Mistral',['key']],['moonshotai','Moonshot AI',['key']],['nvidia','NVIDIA',['key']],
  ['opencode','OpenCode Zen',['key']],['together','Together',['key']],['vercel-ai-gateway','Vercel AI Gateway',['key']],['zai','Z.AI',['key']]
];
const STARTS = {
  pi:{anthropic:'subscription',openai:'subscription',deepseek:'key',google:{kind:'env',name:'GEMINI_API_KEY'},writer:{kind:'config'}},
  opencode:{opencode:'key','github-copilot':'subscription'}
};
const ownOf = {pi:[['writer','writer',['key']]],opencode:[]};
/** What a login asks, one question after the other. code: a device code. browser: a page, which can show a code to paste. */
function questionsOf(agent, provider, way) {
  if (way === 'key') return [{type:'secret'}];
  if (provider === 'github-copilot') return [
    ...(agent === 'opencode' ? [{type:'select',message:'Select GitHub deployment type',options:[{id:'github.com',label:'GitHub.com'},{id:'enterprise',label:'GitHub Enterprise'}]}] : [
      {type:'text',message:'GitHub Enterprise URL or domain. Leave it empty for github.com.',placeholder:'company.ghe.com',isOptional:true}]),
    {type:'code',userCode:'8F2C-91BD',url:'https://github.com/login/device'}
  ];
  return [{type:'browser',isPasted:['anthropic','openai','xai'].includes(provider)}];
}

/** tell(): something changed. */
module.exports = function createProviderSamples(tell) {
  const agents = new Map(),timers = new Map();
  const faults = {fault:false};
  function at(id) {
    if (!STARTS[id]) return;
    if (!agents.has(id)) agents.set(id,{list:[...ownOf[id],...PI].map(([key,name,ways]) => {
      const start = STARTS[id][key];
      return {id:key,name,ways,connection:typeof start === 'string' ? {kind:start} : start};
    })});
    return agents.get(id);
  }
  function ask(id) {
    const {flow} = at(id);
    clearTimeout(timers.get(id));
    flow.question = flow.left[0];
    // A page in the browser and a device code end by themselves when the user is done there.
    if (['browser','code'].includes(flow.question.type)) timers.set(id,setTimeout(() => next(id),6000));
    tell();
  }
  function next(id) {
    const agent = at(id),{flow} = agent;
    if (!flow) return;
    flow.left.shift();
    if (flow.left.length) return ask(id);
    clearTimeout(timers.get(id));
    flow.question = {type:'checks'};
    tell();
    timers.set(id,setTimeout(() => {
      if (faults.fault) {
        faults.fault = false;
        flow.question = {type:'failed',reason:flow.way === 'key' ? 'The provider refused the key (401).' : 'The login was not finished in 5 minutes.'};
      } else {
        agent.list.find(({id}) => id === flow.provider).connection = {kind:flow.way === 'key' ? 'key' : 'subscription'};
        agent.flow = undefined;
      }
      tell();
    },900));
  }
  return {
    /** {state, list: [{id, name, ways, connection}], flow: {provider, way, question}}, or nothing for an agent with one login. */
    of:at,
    login(id, provider, way) {
      at(id).flow = {provider,way,left:questionsOf(id,provider,way)};
      ask(id);
    },
    /** Enterprise takes one more question. */
    answer(id, value) {
      const {flow} = at(id);
      // To try a failure.
      faults.fault ||= value === 'bad';
      if (value === 'enterprise') flow.left.splice(1,0,{type:'text',message:'GitHub Enterprise URL or domain',placeholder:'company.ghe.com'});
      next(id);
    },
    cancel(id) {
      clearTimeout(timers.get(id));
      at(id).flow = undefined;
      tell();
    },
    logout(id, provider) {
      at(id).list.find(({id}) => id === provider).connection = undefined;
      tell();
    }
  };
};
