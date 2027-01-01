// A search of the agent in the history of the chats, as its own step with what it found. The agent runs it as a command,
// and `circus` answers a program with JSON.
const {reasonOf} = require('real/results');

// A search as the whole command. A change of the folder before it and a pipe after it change nothing about it.
const SEARCH = /^\s*(?:cd\s+\S+\s*&&\s*)?(?:circus|hc)\s+history\s+search\s+(?<given>(?:"(?:\\.|[^"\\])*"|'[^']*'|[^"'|;&<>\n])*?)\s*(?:2>&1\s*)?(?:\|[^;&\n]*(?:2>&1)?\s*)?$/;
const WORD = /(?:"(?:\\.|[^"\\])*"|'[^']*'|[^\s"'])+/g;
const unquote = word => word.replace(/"((?:\\.|[^"\\])*)"|'([^']*)'/g,(whole,double,single) => single ?? double.replace(/\\(["\\$`])/g,'$1'));
// What the options say about the search. Those with a value have a function.
const LIMITS = {'--own':'own chat','--messages':'messages','--failed':'failed steps','--project':name => name,'--chat':name => name,
  '--agent':name => name,'--since':time => 'since '+time,'--until':time => 'until '+time,'--limit':() => '','--json':''};
const counted = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

function read(given) {
  const words = [],limits = [],rest = given.match(WORD)?.map(unquote) ?? [];
  while (rest.length) {
    const [name,...inline] = rest.shift().split('='),limit = Object.hasOwn(LIMITS,name) ? LIMITS[name] : undefined;
    if (limit === undefined) words.push([name,...inline].join('='));
    else limits.push(typeof limit === 'function' ? limit(inline.length ? inline.join('=') : rest.shift() ?? '') : limit);
  }
  return [words.filter(word => word !== '--').join(' '),...limits].filter(Boolean).join(' · ');
}
// The reader knows the day of the step, so another day has to say which.
function timeOf(time, at) {
  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return '';
  return date.toDateString() === new Date(at).toDateString() ? date.toTimeString().slice(0,5) : date.toLocaleDateString('en',{month:'short',day:'numeric'});
}
function readFound(output) {
  try {
    const found = JSON.parse(output.slice(output.indexOf('{'),output.lastIndexOf('}')+1));
    return Array.isArray(found.hits) && found.hits.every(({id,chat}) => typeof id === 'string' && chat) ? found : undefined;
  } catch {}
}

/** action: what the step of the command shows. at: when it ran. Returns the action of a search, or nothing for another command. */
module.exports = function readHistorySearch(action, at) {
  const {given} = SEARCH.exec(action.command)?.groups ?? {};
  if (given === undefined) return;
  const {output = '',exit} = action,found = exit ? undefined : readFound(output);
  const search = {...action,kind:'other',name:'history',words:['Searched history','Searching history'],path:read(given)};
  if (exit) return {...search,error:reasonOf(output) || 'Failed'};
  // A program after the pipe can print something else.
  if (!found) return search;
  const noun = found.hits.every(({from}) => from === 'step') ? 'step' : 'result';
  return {...search,scope:found.count ? `${counted(found.count,noun)} in ${counted(found.chats,'chat')}` : 'nothing found',
    ...(found.hits.length && {hits:found.hits.map(({id,chat,from,quote,time,title}) => ({id,from,quote,title,when:timeOf(time,at),chat:chat.name,gone:chat.gone}))})};
};
