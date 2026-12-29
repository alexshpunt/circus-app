// Reads the tags and the words of HTML without a page, so it works in Node.js too. Nothing loads or runs.
const TAG = /<!--[\s\S]*?-->|<(\/?)([a-z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
const ATTRIBUTE = /([^\s"'=/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?/g;
const HAS_NO_END = new Set('area br col embed hr img input link meta source track wbr'.split(' '));
const NAMED = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:'\u00a0'};

const decode = text => text.replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|(\w+));/gi,(whole,hex,number,name) => {
  if (name) return NAMED[name] ?? whole;
  const code = hex ? parseInt(hex,16) : Number(number);
  return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
});
const attributesOf = source => Object.fromEntries([...source.matchAll(ATTRIBUTE)].map(([,name,...values]) => [name.toLowerCase(),decode(values.find(value => value !== undefined) ?? '')]));

/** Returns {words, elements}. An element is {name, attributes, parent, from, to}: its text is words.slice(from, to). */
module.exports = function readHtml(html) {
  const elements = [];
  let words = '',at = 0,parent;
  for (const {0:tag,1:end,2:given,3:source,index} of html.matchAll(TAG)) {
    words += decode(html.slice(at,index));
    at = index + tag.length;
    if (!given) continue;
    const name = given.toLowerCase();
    if (end) {
      let open = parent;
      while (open && open.name !== name) open = open.parent;
      // An end without a start changes nothing.
      if (!open) continue;
      for (; parent !== open.parent; parent = parent.parent) parent.to = words.length;
      continue;
    }
    const element = {name,attributes:attributesOf(source),parent,from:words.length};
    elements.push(element);
    if (HAS_NO_END.has(name)) element.to = words.length;
    else parent = element;
  }
  words += decode(html.slice(at));
  for (; parent; parent = parent.parent) parent.to = words.length;
  return {words,elements};
};
