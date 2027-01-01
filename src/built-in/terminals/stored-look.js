// The choices for the look of all terminals, in the storage of the window.
const KEY = 'circus.terminals.look';
// Without a choice the text is that of the code in the chat: the same font and the same size.
// The colors belong to the theme of Circus.
const NORMAL = {font:'chat',size:'chat',typing:'free'};

function read() {
  try { return {...NORMAL,...JSON.parse(localStorage.getItem(KEY))}; } catch { return NORMAL; }
}
function write(look) {
  try { localStorage.setItem(KEY,JSON.stringify(look)); } catch {}
}
module.exports = {KEY,read,write,builtIn:'JetBrains Mono',sizes:{min:8,max:32}};
