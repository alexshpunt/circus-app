// Who sent a message of another agent. The message has only the address of a terminal, and the name that the sender had
// then. The host knows the chat behind the address, and the sidebar knows how the user calls this chat now.

const {readTitle} = require('real/agent-message');

/**
 * ask(address): {agent, session, title} from the host. known: what this chat learned before, by address. It is kept with
 * the chat, because the host forgets a closed helper. keep(): saves it. projects(): the sidebar, once it is there.
 * machine(): of this chat. changed(): the rows can look different.
 */
module.exports = function createSenders({ask,known,keep,projects,machine,changed}) {
  const asked = new Set();
  let shown = '';

  async function learn(address) {
    asked.add(address);
    try {
      const {agent,session,title} = await ask(address);
      known[address] = {agent,session,title};
    } catch {
      // An earlier host, a terminal of another machine or a deleted chat: the name in the message stays.
      return;
    }
    keep();
    update();
  }
  function of({address,name}) {
    const sender = known[address];
    if (address && !sender && !asked.has(address)) learn(address);
    const chat = sender && projects()?.withSession({...sender,machine:machine()});
    return {agent:sender?.agent,chat,name:readTitle(chat?.name) || readTitle(sender?.title) || name || address};
  }
  /** Draws the messages again if a sender got another name, or if its chat came or went. */
  function update() {
    const now = JSON.stringify(Object.keys(known).map(address => {
      const {name,chat} = of({address});
      return [address,name,!!chat];
    }));
    if (now === shown) return;
    shown = now;
    changed();
  }
  return {of,update,open:message => projects().select(of(message).chat)};
};
