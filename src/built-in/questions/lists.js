// The things of a chat as a list for a text and as data for a script. The window and the command of circus use it.
const KINDS = [{kind:'question',name:'Questions'},{kind:'picture',name:'Pictures'},{kind:'file',name:'Files'},{kind:'quote',name:'Quotes'},{kind:'link',name:'Links'}];
const HAS_FILES = ['picture','file'];

/** What a script needs of a thing. */
const DATA = {
  question:({question,answer,state}) => ({question:question.prompt,answer:state === 'closed' ? answer : null,...question.options.length ? {options:question.options.map(({label}) => label)} : {}}),
  link:({title,url,said}) => ({title,url,said}),
  picture:({path}) => ({path}),
  file:({path}) => ({path}),
  quote:({path,line,last}) => ({path,lines:[line,last]})
};
const indent = text => text.replaceAll('\n','\n  ');
const MARKDOWN = {
  question:({question,answer}) => `- **${indent(question)}**\n\n  ${indent(answer ?? 'Open')}\n`,
  link:({title,url,said}) => `- [${title.replace(/[[\]]/g,'\\$&')}](${url})${said && said !== title ? `: ${said}` : ''}`,
  picture:({path}) => `- ${path}`,
  file:({path}) => `- ${path}`,
  quote:({path,lines:[first,last]}) => `- ${path}:${first === last ? first : `${first}-${last}`}`
};

/** groups: the kinds of the tab, [{kind, name}]. things: what the tab has now. Returns [{kind, name, items}] without the empty ones. */
const dataOf = (groups, things) => groups.map(({kind,name}) => ({kind,name,items:things.filter(thing => thing.kind === kind).map(DATA[kind])})).filter(({items}) => items.length);
/** A list with one kind needs no heading. */
const markdownOf = parts => parts.map(({kind,name,items}) => (parts.length > 1 ? `## ${name}\n\n` : '') + items.map(MARKDOWN[kind]).join('\n').trim()).join('\n\n') + '\n';
/** isAll: the names of the kinds stay, also when the chat has only one. */
const jsonOf = (parts, isAll) => JSON.stringify(isAll ? Object.fromEntries(parts.map(({name,items}) => [name.toLowerCase(),items])) : parts[0].items,null,2) + '\n';
/** A path inside of the archive. A file outside of the project keeps its folders. */
const nameIn = path => path.replace(/^([a-z]):/i,'$1').split('/').filter(part => part && part !== '.' && part !== '..').join('/');

/** What a search reads of a thing: all that the user sees of it, and the words of the agent about it. */
const wordsOf = ({question,answer,title,url,said,path,words}) => [question?.prompt,...question?.options.map(({label}) => label) ?? [],answer,title,url,said,path,words].filter(Boolean).join('\n');
/** Whether the thing has all these words. */
function fits(thing, words) {
  const text = wordsOf(thing).toLowerCase();
  return words.every(word => text.includes(word.toLowerCase()));
}
module.exports = {KINDS,HAS_FILES,dataOf,markdownOf,jsonOf,nameIn,fits};
