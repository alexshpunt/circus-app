// The choices for the look of all terminals, in the storage of the window.
const KEY = 'circus.terminals.look';
// Without a choice the text is that of the code in the chat: the same font and the same size.
// follows: light or dark together with Circus. Else 'always' says which of the two themes it is.
const NORMAL = {follows:true,always:'light',light:'paper',dark:'warm',font:'chat',size:'chat',typing:'free'};

function read() {
  try { return {...NORMAL,...JSON.parse(localStorage.getItem(KEY))}; } catch { return NORMAL; }
}
function write(look) {
  try { localStorage.setItem(KEY,JSON.stringify(look)); } catch {}
}
module.exports = {KEY,read,write,builtIn:'JetBrains Mono',sizes:{min:8,max:32}};
