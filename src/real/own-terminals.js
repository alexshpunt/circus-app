// The terminals that the user started in this chat. They belong to the user alone, so the agent does not hear of them.
// They run in Circus Core on the machine that the chat had at their start, and go on without the window.
const attachTo = require('real/screens');

/** The terminals of one chat, as the core tells them, each with its machine and its name. kept: see below. */
function shellsOf(links, {chat,machines}) {
  return machines.flatMap(machine => links.shellsOn(machine).filter(shell => shell.chat === chat)
    .map(shell => ({...shell,machine,name:'Terminal' + (shell.number > 1 ? ' ' + shell.number : '')})));
}

/**
 * links: the connections of the page to the agent hosts. place(): the machine and the folder of the chat now.
 * kept: {get(), set(value)}, saved with the chat: {chat, machines}. chat: the name that the core has for this chat, because
 * a new chat has no session yet. machines: where it started terminals, '' for this computer. kept.name(): the ID of its row, so that
 * all windows give the chat the same name. Nothing for an old ID such as n157, which another chat of another app can have too.
 * changed(): the list is another one. The other functions: see `terminals` in extensions/api.js.
 */
module.exports = function createOwnTerminals({links,place,kept,toClock,changed}) {
  const machines = () => kept.get()?.machines ?? [];
  const all = () => kept.get() ? shellsOf(links,kept.get()) : [];
  const find = id => all().find(shell => shell.id === id);
  const linkOf = id => links.on(find(id)?.machine);
  // It tells about its terminals as soon as it is connected.
  machines().forEach(links.on);
  let shown = JSON.stringify(all());

  return {
    /** The list of a machine changed, maybe for another chat. */
    look() {
      const now = JSON.stringify(all());
      if (now === shown) return;
      shown = now;
      changed();
    },
    has:id => !!find(id),
    list:() => all().map(({id,name,machine,started_at,ended_at,exit_code,folder}) => ({
      id,machine,folder,isOwn:true,name,command:'',program:'',canStop:true,
      // The chat can be on another machine by now.
      ...(machine !== (links.machineOf(place().machine) ?? '') && {isElsewhere:true}),
      isRunning:!ended_at,began:toClock(Date.parse(started_at)),
      ...(ended_at && {end:toClock(Date.parse(ended_at)),exit:exit_code ?? undefined})
    })),
    output:id => linkOf(id).output(id),
    attach:(id, screen) => attachTo(linkOf(id),id,screen,() => !!find(id) && !find(id).ended_at),
    /** The caller chooses the ID. A second start with the same ID starts nothing. */
    async start(id) {
      const {folder,machine:name} = place(),machine = links.machineOf(name) ?? '';
      const {chat = kept.name?.() ?? crypto.randomUUID()} = kept.get() ?? {};
      if (!machines().includes(machine)) kept.set({chat,machines:[...machines(),machine]});
      await links.on(machine).startShell(id,chat,folder);
    },
    async stop(id) {
      await linkOf(id).endShell(id);
    }
  };
};
module.exports.shellsOf = shellsOf;
