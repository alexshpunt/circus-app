// Invented answers for the prototype. They come as Circus Core gives them, after the time that an installation takes.
const offer = (id, name, vendor, description, more) => ({id,name,vendor,description,website:`https://example.com/${id}`,icon:null,version:'1.0.0',program:null,way:{kind:'npm'},...more});
const OFFERS = [
  offer('gemini','Gemini CLI','Google','An agent for the terminal with the models of Google',{version:'0.28.0'}),
  offer('goose','Goose','Block','An open agent that works with many providers',{version:'1.31.1',way:{kind:'archive',checked:true}}),
  offer('cline','Cline','Cline','An autonomous coding agent that plans first and then changes files',{version:'2.4.0',program:'/home/ada/.local/bin/cline'}),
  offer('cursor','Cursor','Cursor','The agent of the Cursor editor',{version:'2027.01.01',way:{kind:'archive',checked:false}}),
  offer('openhands','OpenHands','OpenHands','An open agent for software work',{version:null,way:null})
];

/** after(ms, run): runs it later. */
module.exports = function createOwnAgentSamples({after}) {
  const agents = [{id:'goose',name:'Goose',command:['/home/ada/.circus/agents/goose/1.30.0/goose','acp'],env:{},icon:null,version:'1.30.0',extension:null}];
  const wait = ms => new Promise(resolve => after(ms,resolve));
  const put = agent => {
    const at = agents.findIndex(({id}) => id === agent.id);
    agents.splice(at < 0 ? agents.length : at,at < 0 ? 0 : 1,{icon:null,version:null,extension:null,env:{},...agent});
  };
  return {async ask({method,path,body}) {
    const [,kind,id] = path.split('/');
    if (method === 'POST') {
      const {name,version,program} = OFFERS.find(offer => offer.id === id);
      await wait(program ? 800 : 3000);
      put({id,name,command:[program ?? `/home/ada/.circus/agents/${id}/${version}/${id}`,'acp'],version:program ? null : version});
    }
    if (method === 'PUT') {
      await wait(800);
      if (body.command[0].includes('fail')) return {status:400,body:{error:`${body.command[0]} ended before it answered as an agent`}};
      put({id,...body});
    }
    if (method === 'DELETE') {
      await wait(300);
      agents.splice(agents.findIndex(agent => agent.id === id),1);
    }
    return {status:200,body:structuredClone(method !== 'GET' ? {} : kind === 'registry' ? OFFERS : {agents,problems:[]})};
  }};
};
