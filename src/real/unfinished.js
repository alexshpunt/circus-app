// Reads JSON that an agent still writes: closes what is open, so that the text so far can show.
const UNFINISHED_ESCAPE = /^\\(?:u[\da-f]{0,3})?$/i;

module.exports = function readUnfinished(json) {
  const closers = [];
  let inText = false,escape = -1;
  for (let at = 0; at < json.length; at++) {
    const character = json[at];
    if (inText && character === '\\') escape = at++;
    else if (character === '"') inText = !inText;
    else if (inText) continue;
    else if (character === '{') closers.push('}');
    else if (character === '[') closers.push(']');
    else if (character === '}' || character === ']') closers.pop();
  }
  const cut = inText && escape >= 0 && UNFINISHED_ESCAPE.test(json.slice(escape));
  const known = cut ? json.slice(0,escape) : json;
  try {
    return JSON.parse(known + (inText ? '"' : '') + closers.reverse().join(''));
  } catch {
    // The name of a field without its value yet.
    return undefined;
  }
};
