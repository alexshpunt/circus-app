// Runs the half of an extension for circus in the check itself, with a stand-in of Circus Core. So the page of a check gets
// the answers of the real commands.

/** The arguments of the command by its usage, such as "gifs search [words...]". given: the words after its name. */
function readArgs(usage, options, given) {
  const args = {},plain = [];
  for (let at = 0; at < given.length; at++) {
    if (given[at] === '--') {
      plain.push(...given.slice(at + 1));
      break;
    }
    const name = given[at].startsWith('--') && given[at].slice(2);
    if (!name) plain.push(given[at]);
    else if (!options?.[name]) throw new Error(`Unknown option --${name}`);
    else args[name] = options[name].value ? given[++at] : true;
  }
  for (const [,name,isList] of usage.matchAll(/[<[]([\w-]+)(\.\.\.)?[>\]]/g)) {
    const value = isList ? plain.splice(0) : plain.shift();
    if (value?.length) args[name] = value;
  }
  return args;
}

/**
 * start: the default export of the half. host(method, path, body) and chat play Circus Core. Returns {keys, run(argv)}.
 * run() resolves with the JSON of the command, or with {error}.
 */
module.exports = function createHc(start, {host,chat = null} = {}) {
  const commands = [],keys = new Map();
  start({
    addCommand:(usage,command) => commands.push({usage,name:usage.replace(/ [<[].*/,''),...command}),
    host,
    ownChat:async () => chat,
    keys:{get:async name => keys.get(name),set:async (name,key) => key ? keys.set(name,key) : keys.delete(name)}
  });
  return {keys,async run(argv) {
    const words = argv.join(' '),command = commands.find(({name}) => words === name || words.startsWith(name + ' '));
    if (!command) return {error:`Unknown command: circus ${words}`};
    try {
      const given = argv.slice(command.name.split(' ').length);
      return (await command.run(readArgs(command.usage,command.options,given),{folder:'/',caller:'check'})).json;
    } catch (error) {
      return {error:error.message};
    }
  }};
};
