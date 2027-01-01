#!/usr/bin/env node
// Speaks ACP v1 in the place of OpenCode, for a check that needs a second agent beside Pi. It answers with what it got before
// the message of the user, so the check sees what Circus Core gave it. With a file .no-login next to it, it wants a login.
import { existsSync } from 'node:fs';
import { createInterface } from 'node:readline';

const send = message => console.log(JSON.stringify({jsonrpc:'2.0',...message}));
const talks = new Map();
let count = 0;
const say = (sessionId, role, text) => send({method:'session/update',params:{sessionId,update:{sessionUpdate:role + '_message_chunk',messageId:'m' + ++count,content:{type:'text',text}}}});
const answers = {
  initialize:() => ({protocolVersion:1,agentInfo:{name:'Second',version:'1'},agentCapabilities:{loadSession:true,sessionCapabilities:{close:{},resume:{}}},authMethods:[]}),
  'session/new'() {
    if (existsSync(process.argv[1] + '.no-login')) throw Object.assign(new Error('Authentication required'),{code:-32000});
    const sessionId = 'second-' + process.pid + '-' + ++count;
    talks.set(sessionId,[]);
    return {sessionId,configOptions:[]};
  },
  'session/load'({sessionId}) {
    for (const [role,text] of talks.get(sessionId) ?? []) say(sessionId,role,text);
    return {configOptions:[]};
  },
  'session/prompt'({sessionId,prompt}) {
    const text = prompt.map(({text = ''}) => text).join('\n');
    // A reminder of `circus work` can come at any moment after an answer.
    if (text.startsWith('<circus from="Work">')) return {stopReason:'end_turn'};
    const answer = text.includes('There are twelve mugs.') ? 'I know of the twelve mugs.' : 'I know nothing of before.';
    talks.get(sessionId)?.push(['user',text],['agent',answer]);
    say(sessionId,'agent',answer);
    return {stopReason:'end_turn'};
  }
};
createInterface({input:process.stdin}).on('line',line => {
  const {id,method,params} = JSON.parse(line);
  if (id === undefined || !method) return;
  try {send({id,result:answers[method]?.(params) ?? {}})}
  catch ({code,message}) {send({id,error:{code,message}})}
}).on('close',() => process.exit());
if (process.argv[2] !== 'acp') process.exit();
