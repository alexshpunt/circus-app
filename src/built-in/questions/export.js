// Takes the things of the tab Resources out of Circus: as a list for a text, as data for a script, or the files themselves.
const {button,drawing,count} = require('./dom');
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
const jsonOf = parts => JSON.stringify(parts.length > 1 ? Object.fromEntries(parts.map(({name,items}) => [name.toLowerCase(),items])) : parts[0].items,null,2) + '\n';
/** A path inside of the archive. A file outside of the project keeps its folders. */
const nameIn = path => path.split('/').filter(part => part && part !== '.' && part !== '..').join('/');

/** read(): resolves with all things of the chat. Returns {button(groups)}. */
function createExport({kit,chat}, {read}) {
  async function saveFiles(parts, name, isAll) {
    const paths = parts.filter(({kind}) => HAS_FILES.includes(kind)).flatMap(({items}) => items.map(({path}) => path)),files = [];
    for (const path of paths) {
      const content = await chat.readFile(path).catch(() => null);
      if (content) files.push({name:nameIn(path),content});
    }
    if (!files.length) throw new Error('Circus cannot read these files');
    const lost = paths.length - files.length;
    if (isAll) files.push({name:'resources.md',content:markdownOf(parts)},{name:'resources.json',content:jsonOf(parts)});
    kit.save(name + '.zip',await kit.zip(files));
    return lost ? `Saved ${name}.zip without ${count(lost,'file')} that Circus cannot read` : `Saved ${name}.zip`;
  }
  function openMenu(anchor, groups) {
    const isAll = groups.length > 1,name = isAll ? 'resources' : groups[0].name.toLowerCase();
    /** Runs act(parts), and shows its words or the fault. */
    const run = act => async () => {
      try {
        const words = await act(dataOf(groups,await read()));
        if (words) kit.toast(words);
      } catch (error) {
        kit.toast(error.message);
      }
    };
    kit.menu({anchor,align:'right',onPick:row => row.run(),items:[
      {name:'Copy as Markdown',lead:kit.icon('copy'),run:run(parts => {kit.copy(markdownOf(parts))})},
      {name:'Save as JSON',lead:kit.icon('file'),run:run(parts => {
        kit.save(name + '.json',new Blob([jsonOf(parts)],{type:'application/json'}));
        return `Saved ${name}.json`;
      })},
      ...groups.some(({kind}) => HAS_FILES.includes(kind)) ? [{name:'Save the files as ZIP',lead:kit.icon('archive'),run:run(parts => saveFiles(parts,name,isAll))}] : []
    ]});
  }
  return {button(groups) {
    const title = groups.length > 1 ? 'Export everything of this chat' : 'Export ' + groups[0].name.toLowerCase();
    const open = button('icon-button','',event => {
      // The button can stand in the line that folds its card.
      event.preventDefault();
      openMenu(open,groups);
    },title);
    open.append(drawing(kit.icon('export')));
    return open;
  }};
}
module.exports = Object.assign(createExport,{dataOf,markdownOf,jsonOf,nameIn});
