// Samples of what a chat finds on each machine: folders, agents and their models. A real chat fills them itself.
const MACHINES = [
  { id: "laptop-wsl", name: "laptop · WSL", here: "WSL", desc: "Ubuntu on this laptop", ok: true },
  { id: "laptop-win", name: "laptop · Windows", here: "", desc: "This laptop", ok: true },
  { id: "remote-wsl", name: "workstation · WSL", desc: "SSH", ok: true },
  { id: "vps", name: "vps", desc: "SSH · not reachable", ok: false },
];
MACHINES.forEach((machine,index)=>{machine.name=host.machineLabels?.[index]??machine.name});
const FOLDERS = {
  "laptop-wsl": ["~/dev/circus", "~/dev/shop", "~/dev/website", "~/dev/notes"],
  "laptop-win": ["C:\\dev\\playground", "C:\\Users\\demo\\Documents"],
  "remote-wsl": ["~/dev/shop", "~/dev/renderer"],
  "vps": [],
};
// Harnesses found on the machine; models per harness.
const sharedLevels = ["low","medium","high","xhigh","max"];
const codexModels = [{"id":"gpt-6.3-astra","levels":["low","medium","high","xhigh","max","ultra","persistent"],"default":"medium"},{"id":"gpt-6.2-astra","levels":["low","medium","high","xhigh","max","ultra"],"default":"low"},{"id":"gpt-6.2-sol","levels":["low","medium","high","xhigh","max","ultra"],"default":"low"},{"id":"gpt-6.1-terra","levels":["low","medium","high","xhigh","max","ultra"],"default":"low"},{"id":"gpt-6.1-sol","levels":["low","medium","high","xhigh","max","ultra"],"default":"low"},{"id":"gpt-6-astra","levels":["low","medium","high","xhigh","max","ultra"],"default":"medium"},{"id":"gpt-6-sol","levels":["low","medium","high","xhigh","max","ultra"],"default":"medium"},{"id":"gpt-6-luna","levels":["low","medium","high","xhigh","max"],"default":"medium"},{"id":"gpt-5.6-luna","levels":["low","medium","high","xhigh","max"],"default":"medium"}];
const claudeModels = ["claude-opus-5-5","claude-sonnet-5-5","claude-haiku-5-5","claude-fable-5-2"];
const piAgent = {id:"pi", name:"Pi", models:["gpt-6.3-astra","gpt-6.2-astra","gpt-6.2-sol","gpt-6.1-terra","gpt-6.1-sol","gpt-6-astra","gpt-6-sol","gpt-6-luna","gpt-5.6-luna","claude-opus-5-5","claude-sonnet-5-5","claude-haiku-5-5","claude-fable-5-2"], levels:sharedLevels};
const codexAgent = {id:"codex", name:"Codex", models:codexModels.map(m=>m.id), levels:sharedLevels};
const claudeAgent = {id:"claude", name:"Claude Code", models:claudeModels, levels:sharedLevels};
const antigravityAgent = {id:"antigravity", name:"Antigravity", models:["Gemini"], levels:sharedLevels};
const HARNESSES = {
  "laptop-wsl":[piAgent,claudeAgent,codexAgent,antigravityAgent],
  "laptop-win":[piAgent,{...claudeAgent,missing:true},codexAgent],
  "remote-wsl":[piAgent,codexAgent], "vps":[]
};
function levelsFor(agent,model){
  if(agent.real)return agent.levels;
  return agent.id==="codex" ? codexModels.find(m=>m.id===model).levels : agent.levels;
}

// Sample facts about the models, as an agent reports them. Sizes are in thousands of tokens, prices are
// dollars per million tokens. The names and numbers are invented.
const modelCatalog=(()=>{
  const facts={
    'gpt-6.3-astra':[272,5,30],'gpt-6.2-astra':[272,4,24],'gpt-6.2-sol':[272,2,12],'gpt-6.1-terra':[272,2,10],
    'gpt-6.1-sol':[272,1.5,9],'gpt-6-astra':[272,3,18],'gpt-6-sol':[272,1.25,8],
    'gpt-6-luna':[128,.25,2,'text'],'gpt-5.6-luna':[128,.2,1.6,'text'],
    'claude-opus-5-5':[200,5,25],'claude-sonnet-5-5':[1000,3,15],'claude-haiku-5-5':[200,1,5],'claude-fable-5-2':[200,10,50],
    Gemini:[1000,2,12],
  };
  // The same model can come from two providers, with another limit and another bill.
  const more={
    'GitHub Copilot':{
      'claude-opus-5-5':[128,5,25],'claude-sonnet-5-5':[128,3,15],'gpt-6.2-astra':[128,4,24],'gemini-4-pro':[128,2,12],
    },
    OpenRouter:{
      'anthropic/claude-opus-5-5':[200,5,25],'anthropic/claude-sonnet-5-5':[1000,3,15],'anthropic/claude-haiku-5-5':[200,1,5],
      'openai/gpt-6.3-astra':[272,5,30],'openai/gpt-6.2-sol':[272,2,12],'openai/gpt-6-luna':[128,.25,2,'text'],
      'google/gemini-4-pro':[1000,2,12],'google/gemini-4-flash':[1000,.3,2.5],'google/gemma-4-27b':[128,.1,.2],
      'deepseek/deepseek-v4':[164,.3,1.1,'text'],'deepseek/deepseek-v4-lite':[164,.1,.4,'text'],
      'qwen/qwen4-max':[256,1.2,6,'text'],'qwen/qwen4-coder':[256,.3,1.2,'text'],'qwen/qwen4-vl':[131,.4,1.6],'qwen/qwen4-30b':[8,.1,.3,'text'],
      'mistralai/mistral-large-4':[128,2,6],'mistralai/codestral-3':[256,.3,.9,'text'],
      'x-ai/grok-5':[256,3,15],'x-ai/grok-5-fast':[2000,.2,.5],'moonshotai/kimi-k3':[262,.6,2.5,'text'],
      'z-ai/glm-6':[205,.6,2.2,'text'],'z-ai/glm-6-air':[131,.2,1.1,'text'],'minimax/minimax-m3':[205,.3,1.2,'text'],
      'meta-llama/llama-5-large':[1000,.2,.6],'cohere/command-b':[256,2.5,10,'text'],'nvidia/nemotron-4':[131,.1,.4,'text'],
    },
  };
  const entry=(from,key,id,[size,input,output,text]=[])=>({key,id,from,size,input,output,images:!text});
  const maker=id=>id.startsWith('gpt')?'OpenAI':id.startsWith('claude')?'Anthropic':'Google';
  // The key is the name in the state of a session. It is unique across the providers.
  const others=Object.entries(more).flatMap(([from,models])=>
    Object.entries(models).map(([id,values])=>entry(from,from+'/'+id,id,values)));
  const listed=key=>entry(maker(key),key,key,facts[key]);
  return {
    list:agent=>[...agent.models.map(listed),...agent.id==='pi'?others:[]],
    find:key=>others.find(model=>model.key===key)??(facts[key]?listed(key):{key,id:key.split('/').pop(),from:''}),
    recent:agent=>agent.id==='pi'
      ?['gpt-6.3-astra','claude-opus-5-5','OpenRouter/moonshotai/kimi-k3','claude-sonnet-5-5']:[],
  };
})();
const defaultLevel=(agent,model)=>agent.id==='codex'&&codexModels.find(m=>m.id===model)?.default||'medium';
