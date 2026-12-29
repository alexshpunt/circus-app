// The messages of one conversation that the agent has not taken yet. Some wait at the agent, and the agent host keeps the
// others itself: it tells the complete list of its own after each change. See the protocol of the agent host.
const readAgentMessages = require('real/agent-message');

const RANKS = {agent:0,host:1,later:2};
const rankOf = ({mode,isKept}) => isKept ? RANKS.host : mode === 'steer' ? RANKS.agent : RANKS.later;

/**
 * prompts: all messages that this page or the journal knows, by their ID. sent: those that the agent has not shown.
 * queue: those that the user sees above the message field, in the order in which the agent gets them.
 * read(content, id): the text of a message. takeBack(entry): the turn that this message began is gone.
 */
module.exports = function createWaiting({prompts,sent,queue,read,takeBack}) {
  const remove = (list, entry) => {
    const at = list.indexOf(entry);
    if (at >= 0) list.splice(at,1);
  };
  const arrange = () => queue.sort((a, b) => rankOf(a) - rankOf(b) || (a.isKept && b.isKept ? a.place - b.place : 0));

  function add(entry) {
    if (!sent.includes(entry)) sent.push(entry);
    if (!entry.told && !queue.includes(entry)) queue.push(entry);
    arrange();
  }
  function forget(entry) {
    remove(sent,entry);
    remove(queue,entry);
  }
  return {
    add,forget,
    /** Takes the complete list of the host. */
    take(list, at) {
      const kept = new Set(list.map(({requestId}) => requestId));
      list.forEach(({requestId:id,prompt,delivery,isHeld}, place) => {
        const content = JSON.stringify(prompt),known = prompts.get(id);
        const entry = known ?? {id,at,value:read(prompt,id)};
        if (!known) {
          const told = readAgentMessages(entry.value);
          prompts.set(id,Object.assign(entry,told && {told}));
        } else if (known.content && known.content !== content) known.value = read(prompt,id);
        Object.assign(entry,{content,place,isHeld,isKept:true,local:false,mode:delivery === 'queue' ? 'follow-up' : 'steer'});
        if (entry.turn) takeBack(entry);
        add(entry);
      });
      for (const entry of [...sent]) {
        if (!entry.isKept || kept.has(entry.id)) continue;
        // The agent has it now, or it is withdrawn and its answer comes.
        entry.isKept = entry.isHeld = false;
        // A command never stands in the conversation.
        if (entry.command) forget(entry);
      }
      arrange();
    },
    /** The user changed the text. The host has it as soon as it tells the list again. */
    change(entry, value) {
      entry.value = value;
      entry.content = undefined;
    }
  };
};
