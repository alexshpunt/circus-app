// The code of a real chat with a host that answers from a list, for the tests without a browser.
import { load } from '../load-modules.mjs';

const createRealChat = load('real/agent-change');

export const text = value => ({type:'text',text:value});
export const user = (messageId, value) => ({sessionUpdate:'user_message',messageId,content:[text(value)]});
export const answer = (messageId, value) => ({sessionUpdate:'agent_message',messageId,content:[text(value)]});
export const cursor = (cursorId, position, messageId, ability = 'fork') => ({sessionUpdate:'cursor_update',cursorId,anchor:{type:'message',messageId,position},capabilities:{[ability]:{}}});
/**
 * real: what the chat saved, {session, fork, former, unsent}, and `clown`: its ID. page(before): the updates of a part of the history. replay: what the
 * agent tells again. past: the lines of the journal from before. changed(): the chat has to be drawn. more: answers to other requests.
 * facts: what the agent can do. others: more agents, {id, name, options}. ui: more of what the chat calls. Returns what the chat did,
 * say(direction, message) and sayIn(session, direction, message, time), which also speaks for a subagent.
 */
export function openChat(real, {page,replay,more = {},facts = {},others = [],past = [],changed = () => {},ui = {}}) {
  const asked = [],failures = [],problems = [],metas = [],state = {harness:'claude',folder:'~',model:'',level:'',clown:real.clown},agent = {id:'claude',options:[],...facts};
  const listeners = new Map();
  let chat;
  const sayIn = (session, direction, message, time = new Date().toISOString()) => listeners.get(session)?.({time,direction,message});
  const say = (direction, message) => sayIn(chat.save().session,direction,message);
  const answers = {
    'session/fork':() => ({sessionId:'s2'}),
    'session/resume'() {
      const id = 'r1';
      say('to_agent',{id,method:'session/resume',params:{replayFrom:{type:'start'}}});
      for (const update of replay) say('from_agent',{method:'session/update',params:{update}});
      say('from_agent',{id,result:{}});
      say('from_agent',{method:'session/update',params:{update:{sessionUpdate:'state_update',state:'idle'}}});
      return {};
    },
    'session/prompt':() => ({}),
    ...more
  };
  const link = {
    on:() => link,agents:() => [agent,...others],home() {},onRestart() {},
    follow(harness, session, listen) {
      listeners.set(session,listen);
      return () => listeners.delete(session);
    },
    async page(harness, session, before) {
      asked.push(['page',session,before]);
      return page(before,session);
    },
    notify:(harness, method, params) => asked.push([method,params]),
    history:async (harness, session) => ({lines:session === real.session ? past : [],since:new Date().toISOString()}),
    async request(harness, method, params) {
      await undefined;
      if (params._meta) metas.push(params._meta);
      asked.push([method,params.sessionId,...(params.cursorId ? [params.cursorId] : [])]);
      return answers[method](params,say,harness);
    }
  };
  chat = createRealChat({links:link,saved:real.session,children:real.children,fork:real.fork,former:real.former,leaving:real.leaving,offered:real.offered,unsent:real.unsent,state,terminals:{get() {}},clock:Date,
    pictures:{toContent:async value => [text(value)]},
    ui:{changed,stored() {},terminals() {},commands() {},failed:problem => failures.push(problem),connected:error => error && problems.push(error.message),...ui}});
  const texts = () => chat.conversation.turns.flatMap(turn => [turn.user,...turn.responses.map(response => response.text)]);
  return {chat,state,asked,metas,failures,problems,answers,texts,say,sayIn};
}
