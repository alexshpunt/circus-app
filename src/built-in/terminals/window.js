// The settings of the terminals that an agent can change for the user. They are those of the page in settings.js.
const themes = require('./colors');
const installed = require('./installed');
const {KEY,read,write,builtIn,sizes} = require('./stored-look');

const AS_CHAT = 'as-chat',AS_CIRCUS = 'as-circus';
const SIZES = [AS_CHAT,...Array.from({length:sizes.max - sizes.min + 1},(_,at) => String(sizes.min + at))];

module.exports = function addSettings(circus) {
  function change(changes) {
    write({...read(),...changes});
    // The browser tells only the other pages of the window.
    window.dispatchEvent(new StorageEvent('storage',{key:KEY}));
  }
  const themeOf = side => ({name:`terminals.${side}-theme`,title:`${side === 'light' ? 'Light' : 'Dark'} theme of the terminals`,
    about:`The colors of the terminals while they are ${side}.`,values:themes[side].map(([id]) => id),get:() => read()[side],set:id => change({[side]:id})});
  circus.settings.add(() => [
    {name:'terminals.theme',title:'Theme of the terminals',about:`Whether the terminals are light or dark. ${AS_CIRCUS}: together with Circus.`,values:[AS_CIRCUS,'light','dark'],
      get() {
        const {follows,always} = read();
        return follows ? AS_CIRCUS : always;
      },set:value => change(value === AS_CIRCUS ? {follows:true} : {follows:false,always:value})},
    themeOf('light'),themeOf('dark'),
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
    {name:'terminals.typing',title:'Typing in the terminals of agents',about:'free: the user can type at any time. take: only after a press on Take over.',values:['free','take'],
      get:() => read().typing,set:typing => change({typing})}
  ]);
};
