// The choices for the look of all terminals, in the storage of the window.
const KEY = 'circus.terminals.look';
// Without a choice the font and its size are those of the code in the chat. The rows are as close as in other terminals.
// line, letter: the height of a row in percent of the size of the text, and the width of a letter in percent of that in the font.
// The colors belong to the theme of Circus.
const NORMAL = {font:'chat',size:'chat',line:120,letter:100,typing:'free'};

function read() {
  try { return {...NORMAL,...JSON.parse(localStorage.getItem(KEY))}; } catch { return NORMAL; }
}
function write(look) {
  try { localStorage.setItem(KEY,JSON.stringify(look)); } catch {}
}
module.exports = {KEY,read,write,builtIn:'JetBrains Mono',sizes:{min:8,max:32},lines:{min:100,max:200},letters:{min:80,max:130}};
