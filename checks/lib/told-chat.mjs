// A chat that reads the lines of a journal, as a test writes them.
import { load } from '../load-modules.mjs';

const createConversation = load('real/conversation');

const START = Date.parse('2026-01-01T10:00:00Z');
export const text = value => ({type:'text',text:value});
export function chat(options) {
  const conversation = createConversation({folder:'/work/app',...options});
  let seconds = 0;
  const line = (direction, message) => conversation.take({time:new Date(START + 1000 * seconds++).toISOString(),direction,message});
  return {
    conversation,
    page:message => line('to_agent',message),
    agent:message => line('from_agent',message),
    update:(sessionUpdate, fields) => line('from_agent',{method:'session/update',params:{update:{sessionUpdate,...fields}}}),
    prompt:(id, value, mode) => line('to_agent',{id,method:'session/prompt',params:{prompt:[text(value)],...(mode && {_meta:{'app.circus/delivery':mode}})}}),
    exit:() => conversation.take({time:new Date(START + 1000 * seconds++).toISOString(),direction:'host',text:'Exited: exit status: 1'}),
    lose:() => conversation.take({time:new Date(START + 1000 * seconds++).toISOString(),direction:'host',text:'Lost the connection to the keeper (session s1)'})
  };
}
