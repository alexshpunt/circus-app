// Invented instructions for the prototype, in the form in which Circus Core tells them. A sample project has its name as ID.
const {GLOBAL} = require('instructions/client');
const HOUR = 60 * 60 * 1000;
// [place, hours ago, chat, text]. The user wrote those without a chat.
const TEXTS = [
  [GLOBAL,300,null,'Run the tests before you finish.\n'],
  [GLOBAL,40,null,'Run the tests before you finish.\nWrite commit messages in English.\n'],
  ['Development',90,null,'Use pnpm, not npm.\nThe preview server starts with `pnpm dev`.\n'],
  ['Development',2,'Website','Use pnpm, not npm.\nThe preview server starts with `pnpm dev --port 4000`.\nAsk before you change a price.\n']
];
const FILE = '# Website\n\nRun `pnpm check` before each commit.\nThe colors are in `src/theme.css`.\n';

/** chatOf(name): {agent, session} of a sample chat. For the checks: write(place, text, by) is a change of an agent, and
 *  tellChat(name, {place, version}) the row of it in the answer of the chat. */
module.exports = function createSamples(chatOf) {
  const watchers = new Set(),histories = new Map(),chats = new Map();
  let newest = 1000;
  const stepsOf = place => histories.get(place) ?? [];
  function write(place, text, by = null, what = 'changed', time = Date.now()) {
    const steps = stepsOf(place);
    histories.set(place,[{version:newest += 7,time:new Date(time).toISOString(),what,by,text,before:steps[0]?.text ?? ''},...steps]);
    for (const run of [...watchers]) run();
    return {status:200,body:{place,version:newest,text}};
  }
  for (const [place,hours,chat,text] of TEXTS) write(place,text,chat && chatOf(chat),'changed',Date.now() - hours * HOUR);
  return {
    write,newest:place => stepsOf(place)[0],
    tellChat:(name, change) => chats.get(name)(change),
    /** add(change): puts a change of this chat into its history. A chat can have no name, and a change of the user has no chat. */
    follow(name, add) {
      chats.set(name,add);
      for (const [place,steps] of histories) for (const {by,version} of steps) if (by && by.session === chatOf(name).session) add({place,version});
    },
    readFile:async (project, name) => name === 'AGENTS.md' && project.name === 'Development' ? FILE : null,
    async ask({path,body}) {
      if (path === '/instructions') return {status:200,body:{instructions:[...histories].map(([place,[{version,text}]]) => ({place,version,text}))}};
      const place = body.place.row ?? body.place,steps = stepsOf(place);
      if (path === '/instructions/steps') return {status:200,body:{project:place,steps}};
      if (body.version !== (steps[0]?.version ?? 0)) return {status:409,body:{error:'The instructions changed'}};
      return path === '/instructions/undo' ? write(place,steps[0].before,null,'undone') : write(place,body.text);
    },
    watch(run) {
      watchers.add(run);
      return () => watchers.delete(run);
    }
  };
};
