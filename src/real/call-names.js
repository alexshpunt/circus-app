// What a tool does, from its name and its arguments. ACP has only ten kinds of tools, and an agent calls most of its
// extensions "other".
const KINDS = {read:'read',fetch:'read',edit:'edit',delete:'edit',move:'edit',search:'search',execute:'run'};
const NAMES = {
  bash:'run',powershell:'run',remote_powershell:'run',
  read:'read',search:'search',file_search:'search',semantic_search:'search',grep:'search',find:'search',
  write:'edit',edit:'edit',replace:'edit',insert:'edit',delete:'edit',move:'edit',copy:'edit'
};
// The kind of ACP for these is "fetch", but the reader looks for the words of the search.
const WEB = ['web_search','image_search'];
// Done, running, and the arguments that say on what.
const WORDS = {
  computer_click:['Clicked','Clicking',['target']],
  computer_type:['Typed','Typing',['text','target']],
  computer_press:['Pressed','Pressing',['keys','key']],
  computer_open:['Opened','Opening',['url','path','app']],
  show_to_user:['Showed','Showing',['path']],
  listen:['Listened to','Listening to',['source']],
  watch:['Watched','Watching',['source']],
  outline:['Read the outline of','Reading the outline of',['path']],
  diagnostics:['Checked','Checking',['path']],
  compact:['Compacted the context','Compacting the context',[]],
  tool_search:['Searched the tools for','Searching the tools for',['query']],
  skill_search:['Searched the skills for','Searching the skills for',['query']]
};
const LONGEST = 160;
// A command that begins with a pause, and tools that do nothing but wait, such as for another agent.
const PAUSE = /^\s*sleep\s+(\d+(?:\.\d+)?)([smhd]?)(?=\s|[;&]|$)/;
const PAUSE_UNITS = {'':1000,s:1000,m:60_000,h:3_600_000,d:86_400_000};
const WAITS = /^(?:[Ww]ait|[Ss]leep)(?![a-z])/;

/** The name without the MCP server of the tool: mcp__builtin_codemode__codemode is codemode. */
const shortName = name => name?.replace(/^mcp__.+?__(?=[^_])/,'');
/** Whether the call runs a script. OpenCode joins the server and the tool with one line, and Codex has them in the input. */
const isScript = ({name,rawInput}) => /(?:^|_)codemode$/.test(name ?? rawInput?.tool ?? '');
function kindOf({name,kind}) {
  const own = shortName(name);
  return WEB.includes(own) ? 'search' : KINDS[kind] ?? NAMES[own] ?? 'other';
}
const isPlain = value => ['string','number','boolean'].includes(typeof value) && value !== '';
const shorten = value => {
  const line = String(value).trim().split('\n')[0];
  return line.length > LONGEST ? line.slice(0,LONGEST) + '…' : line;
};
// A place in a page is a call of Playwright: getByRole('button',{name:'Send'}).
function targetWords(target) {
  const [,by,first,name] = /^getBy(\w+)\((?:'|")(.+?)(?:'|")(?:,\s*\{[^}]*?name:\s*(?:'|")(.+?)(?:'|"))?/.exec(target) ?? [];
  if (!by) return target;
  return by === 'Role' ? first + (name ? ` “${name}”` : '') : `“${first}”`;
}
/** What a tool without a kind worked on: {words, facts}. Without words the name of the tool stands there. */
function describeOther({name,title,rawOutput}, input) {
  const own = shortName(name),[done,live,fields] = WORDS[own] ?? [],said = Object.entries(input).filter(([,value]) => isPlain(value));
  if (done) {
    const [main] = fields.map(field => input[field]).filter(isPlain),{x,y} = input;
    const place = main !== undefined ? targetWords(shorten(main)) : isPlain(x) && isPlain(y) ? `x ${x}, y ${y}` : '';
    return {words:[done,live],facts:[place,rawOutput?.metadata?.semanticAction?.dom?.title].filter(Boolean).join(' · ')};
  }
  // Agents can write the title for people. Others repeat the name in it.
  if (!name || title && title !== name && title !== own && !title.startsWith(name + ' ')) return {facts:name ? title : ''};
  if (said.length === 1) return {facts:shorten(said[0][1])};
  return {facts:said.map(([key,value]) => `${key}: ${shorten(value)}`).join(' · ')};
}
/** For how long a call only waits, in ms, because the agent wants a pause. */
function plannedWait(name, command) {
  if (WAITS.test(shortName(name) ?? '')) return Infinity;
  const [,count,unit] = PAUSE.exec(command ?? '') ?? [];
  return count ? count * PAUSE_UNITS[unit] : 0;
}
module.exports = {shortName,isScript,kindOf,describeOther,plannedWait};
