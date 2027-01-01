// The providers of Pi and OpenCode on this computer and the login to one of them. Circus Core does the login with the
// agent itself, see its providers module. The key of the user goes only there, and nothing here keeps it.
const {open} = require('links/index');
const {REQUEST_CANCELLED} = require('real/login-ways');

const HAVE_MANY = ['pi','opencode'];
const method = name => `_app.circus/providers/${name}`;
// An older Circus Core passes the request on to the agent, which does not know it.
const UNKNOWN_METHOD = -32601;

/** link: see real/link. tell(): something changed. */
module.exports = function createAgentProviders(link, tell) {
  // {state, list, reason, problem, flow: {provider, way, request, question}}
  const known = new Map();
  const here = () => link.on('');
  const at = id => HAVE_MANY.includes(id) ? known.get(id) ?? known.set(id,{state:'asks',list:[]}).get(id) : undefined;

  async function fetch(id) {
    const own = at(id);
    try {
      const {providers} = await here().request(id,method('list'),{});
      Object.assign(own,{state:'ready',list:providers,reason:undefined});
    } catch (error) {
      // A list from before stays: it is better than none.
      if (error.code === UNKNOWN_METHOD) own.state = 'old';
      else Object.assign(own,{state:own.state === 'ready' ? 'ready' : 'failed',reason:error.message});
    }
  }
  async function read(id) {
    const own = at(id);
    if (!own) return;
    if (own.state === 'failed') {
      own.state = 'asks';
      tell();
    }
    await fetch(id);
    tell();
  }
  async function logIn(id, provider, way) {
    const own = at(id),flow = {provider,way,request:crypto.randomUUID(),question:{type:'starts'}};
    Object.assign(own,{flow,problem:undefined});
    tell();
    try {
      // A new login ends the one before.
      await here().request(id,method('login'),{provider,way},flow.request);
      if (own.flow !== flow) return;
      flow.question = {type:'checks'};
      // The list has the new login before the page leaves the flow.
      await fetch(id);
      if (own.flow !== flow) return;
      own.flow = undefined;
    } catch (error) {
      if (own.flow !== flow) return;
      if (error.code === REQUEST_CANCELLED) own.flow = undefined;
      else flow.question = {type:'failed',reason:error.message};
    }
    tell();
  }
  link.watchNews(method('question'),({agent,machine,params:{requestId,question}}) => {
    const flow = !machine && known.get(agent)?.flow;
    if (flow?.request !== requestId) return;
    flow.question = question;
    // A device code waits for the user to read it, so its page does not open by itself.
    if (question.type === 'browser' && question.url && flow.opened !== question.url) open(flow.opened = question.url,true);
    tell();
  });
  return {
    read,
    /** Nothing for an agent with one login. state: 'asks', 'ready', 'failed', or 'old' for a Circus Core without this. */
    of:at,
    login:logIn,
    async answer(id, value) {
      const own = at(id),{flow} = own;
      if (!flow) return;
      flow.question = {type:flow.question.type === 'secret' ? 'checks' : 'starts'};
      tell();
      try {
        await here().request(id,method('answer'),{requestId:flow.request,value});
      } catch (error) {
        if (own.flow !== flow) return;
        flow.question = {type:'failed',reason:error.message};
        tell();
      }
    },
    cancel(id) {
      const own = at(id),{flow} = own;
      if (!flow) return;
      own.flow = undefined;
      tell();
      if (flow.question.type !== 'failed') here().notify(id,'$/cancel_request',{requestId:flow.request});
    },
    async logout(id, provider) {
      const own = at(id);
      own.problem = undefined;
      try {
        await here().request(id,method('logout'),{provider});
      } catch (error) {
        own.problem = error.message;
      }
      await read(id);
    }
  };
};
