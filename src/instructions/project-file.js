// A file with instructions in the folder of a project, also on another machine.
module.exports = host => async ({machine,folder}, name) => {
  const there = host.agents.on(machine);
  await there.opened;
  const part = await there.file('read',{path:name,folder,from:0});
  return part && new TextDecoder().decode(Uint8Array.from(atob(part.data),character => character.charCodeAt(0)));
};
