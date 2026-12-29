// The sessions that a real agent has on disk, for Open Session in a new chat. See open-session/index.js.
const {listSessions} = require('real/session-list');

/** links: the connections of the page to the agent hosts. projects(): the sidebar, if there is one. */
module.exports = function createEarlierSessions({links,projects}) {
  // The sessions that an agent opens, by their ID. A cancelled one can come again before it is there.
  const starting = new Map();
  return {
    async list({machine,agent,folder}) {
      const link = links.on(machine);
      await link.opened;
      const [sessions,open] = await Promise.all([listSessions(link,agent,folder),link.openSessions(agent).catch(error => {
        // The list works without this note, such as with an older Circus Core.
        console.warn('Circus does not know which sessions are open in a terminal:',error);
        return [];
      })]);
      const terminals = new Map(open.map(({session,terminal}) => [session,terminal]));
      return sessions.map(({sessionId:id,title,updatedAt}) => ({id,title:title || 'Untitled session',updatedAt,terminal:terminals.get(id)}))
        .sort((a,b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0));
    },
    chatOf:({id},{machine,agent}) => projects()?.withSession({agent,session:id,machine:links.machineOf(machine)}),
    show:chat => projects().select(chat),
    /** The agent tells the whole conversation to the host, and the chat reads it there. */
    open({id},{machine,agent,folder}) {
      const ask = (method, params) => links.on(machine).request(agent,method,{sessionId:id,...params});
      let start = starting.get(id);
      if (!start) {
        start = {isWanted:true,opened:ask('session/resume',{cwd:folder,mcpServers:[],replayFrom:{type:'start'}})};
        starting.set(id,start);
        start.opened.finally(() => starting.delete(id)).then(() => {
          if (!start.isWanted) return ask('session/close');
        }).catch(() => {});
      }
      start.isWanted = true;
      return {opened:start.opened,leave() {start.isWanted = false}};
    }
  };
};
