// The logins of the agents on this computer, for their pages in the settings and for the list of all agents. The login of a
// chat is in login.js. The key of the user goes only to the agent, and nothing here keeps it.
const {waysOf,commandOf,browserLogin,keyLogin,tellsLogin,REQUEST_CANCELLED} = require('real/login-ways');

/** 'ada@example.com · Claude Max' */
function accountText(accounts = []) {
  const {email,label} = accounts.find(({active}) => active) ?? accounts[0] ?? {};
  return [...new Set([email,label].filter(Boolean))].join(' · ');
}

/** link: see real/link. tell(): something changed. */
module.exports = function createAgentLogins(link, tell) {
  // {state, account, step, reason, running, isReading, problem}. state: that of ACP, or nothing before the first answer.
  const known = new Map();
  const here = () => link.on('');
  const at = id => known.get(id) ?? known.set(id,{}).get(id);
  const factsOf = id => here().agents().find(agent => agent.id === id);
  function change(id, values) {
    Object.assign(at(id),values);
    tell();
  }
  const hear = (id, {state,accounts}) => change(id,{state,account:accountText(accounts)});
  // An agent can say "unknown" first and tell more when it has asked its service.
  link.watchNews('auth/status_update',({agent,machine,params}) => {
    if (!machine) hear(agent,params);
  });
  async function read(id) {
    if (!tellsLogin(id) || at(id).isReading) return;
    change(id,{isReading:true});
    try {
      hear(id,await here().request(id,'auth/status',{}));
    } catch (error) {
      // The page still has the command.
      change(id,{state:'unknown'});
      console.warn(`${id} does not tell its login:`,error);
    } finally {
      change(id,{isReading:false});
    }
  }
  async function logIn(id, params, step) {
    // The user can cancel and begin again before the first answer comes.
    const running = {id:crypto.randomUUID()};
    change(id,{running,step,reason:undefined,problem:undefined});
    try {
      await here().request(id,'auth/login',params,running.id);
      if (at(id).running !== running) return;
      change(id,{running:undefined,step:undefined,state:'authenticated'});
      read(id);
    } catch (error) {
      if (at(id).running !== running) return;
      const isCancelled = error.code === REQUEST_CANCELLED;
      change(id,{running:undefined,step:isCancelled ? undefined : 'failed',reason:error.message});
    }
  }
  function cancel(id) {
    const {running} = at(id);
    change(id,{running:undefined,step:undefined});
    if (running) here().notify(id,'$/cancel_request',{requestId:running.id});
  }
  return {
    read,
    /** isIn: nothing while nobody knows it. */
    of(id) {
      const {state,account,step,reason,isReading,problem} = at(id),{browser,key} = waysOf(id,factsOf(id)?.login);
      return {isIn:{authenticated:true,unauthenticated:false}[state],loginAccount:account,loginStep:step,loginReason:reason,loginProblem:problem,
        isLoginAsked:!!isReading,login:{browser:!!browser,key:!!key,...commandOf(id)}};
    },
    /** step: that of agents/login-card, or nothing to stop. key: only for 'send'. */
    login(id, step, key) {
      const ways = waysOf(id,factsOf(id)?.login);
      if (step === 'wait' && ways.browser) return logIn(id,browserLogin(ways.browser),step);
      if (step === 'send') return key && ways.key && logIn(id,keyLogin(ways.key,key),step);
      if (step) return change(id,{step});
      cancel(id);
    },
    async logout(id) {
      change(id,{problem:undefined});
      try {
        await here().request(id,'auth/logout',{});
      } catch (error) {
        change(id,{problem:error.message});
      }
      // A key in the environment of the agent stays.
      await read(id);
    }
  };
};
