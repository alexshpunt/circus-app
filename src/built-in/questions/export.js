// The menu that takes the things of the tab Resources out of Circus: as a list, as data for a script, or the files themselves.
const {button,drawing,count} = require('./dom');
const {HAS_FILES,dataOf,markdownOf,jsonOf,nameIn} = require('./lists');

/** read(): resolves with all things of the chat. Returns {button(groups)}. */
function createExport({kit,chat}, {read}) {
  function saveText(name, text, type) {
    kit.save(name,new Blob([text],{type}));
    return `Saved ${name}`;
  }
  async function saveFiles(parts, name, isAll) {
    const paths = parts.filter(({kind}) => HAS_FILES.includes(kind)).flatMap(({items}) => items.map(({path}) => path)),files = [];
    for (const path of paths) {
      const content = await chat.readFile(path).catch(() => null);
      if (content) files.push({name:nameIn(path),content});
    }
    if (!files.length) throw new Error('Circus cannot read these files');
    const lost = paths.length - files.length;
    if (isAll) files.push({name:'resources.md',content:markdownOf(parts)},{name:'resources.json',content:jsonOf(parts,isAll)});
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
      {name:'Copy as JSON',lead:kit.icon('copy'),run:run(parts => {kit.copy(jsonOf(parts,isAll))})},
      {name:'Save as Markdown',lead:kit.icon('file'),run:run(parts => saveText(name + '.md',markdownOf(parts),'text/markdown'))},
      {name:'Save as JSON',lead:kit.icon('file'),run:run(parts => saveText(name + '.json',jsonOf(parts,isAll),'application/json'))},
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
module.exports = createExport;
