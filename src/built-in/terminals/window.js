// The settings of the terminals that an agent can change for the user. They are those of the page in settings.js.
const installed = require('./installed');
const {KEY,read,write,builtIn,sizes,lines,letters} = require('./stored-look');

const AS_CHAT = 'as-chat';
const SIZES = [AS_CHAT,...Array.from({length:sizes.max - sizes.min + 1},(_,at) => String(sizes.min + at))];

const inside = ({min,max}) => text => /^\d+$/.test(text) && Number(text) >= min && Number(text) <= max;
const every = ({min,max}, step) => Array.from({length:(max - min) / step + 1},(_, at) => String(min + at * step));

module.exports = function addSettings(circus) {
  function change(changes) {
    write({...read(),...changes});
    // The browser tells only the other pages of the window.
    window.dispatchEvent(new StorageEvent('storage',{key:KEY}));
  }
  circus.settings.add(() => [
    {name:'terminals.font',title:'Font of the terminals',about:`${AS_CHAT}: the font of the code in the chat. Another font of this computer works too, if all its letters have the same width.`,
      values:[AS_CHAT,builtIn,...installed.all().filter(name => name !== builtIn)],accepts:name => installed.isInstalled(name) && installed.isMono(name),
      get() {
        const {font} = read();
        return font === 'chat' ? AS_CHAT : font;
      },set:font => change({font:font === AS_CHAT ? 'chat' : font})},
    {name:'terminals.size',title:'Size of the text in the terminals',about:'In pixels.',values:SIZES,
      get() {
        const {size} = read();
        return size === 'chat' ? AS_CHAT : String(size);
      },set:size => change({size:size === AS_CHAT ? 'chat' : Number(size)})},
    // No state: the list is for `circus settings`, and the page Terminals shows the field.
    {name:'terminals.line-height',title:'Line height of the terminals',about:'In percent of the size of the text. A smaller number brings the rows closer together.',values:every(lines,10),accepts:inside(lines),
      get:() => String(read().line),set:line => change({line:Number(line)})},
    // No state: as above.
    {name:'terminals.letter-width',title:'Width of the letters in the terminals',about:'In percent of their width in the font. Below 100 they stand closer together.',values:every(letters,5),accepts:inside(letters),
      get:() => String(read().letter),set:letter => change({letter:Number(letter)})},
    {name:'terminals.typing',title:'Typing in the terminals of agents',about:'free: the user can type at any time. take: only after a press on Take over.',values:['free','take'],
      get:() => read().typing,set:typing => change({typing})}
  ]);
};
