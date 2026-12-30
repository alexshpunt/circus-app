// The styles that a part of the page needs outside of Circus: only the rules that fit something in it.
// They are read from the text of the style elements. The rules that the browser gives lose a `font` with a variable in it.
const STATE = /::[\w-]+(?:\([^)]*\))?|:(?:hover|active|focus(?:-visible|-within)?)\b/g;
const OPAQUE = /\/\*[^]*?\*\/|"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'|url\([^)"']*\)|[{};]/g;
const VALUE = /(--[\w-]+)\s*:\s*((?:"[^"]*"|'[^']*'|\((?:"[^"]*"|'[^']*'|[^)"'])*\)|[^;"'(])*)/g;

/** The rules of a style: [{head, body}]. A statement such as @import is not one. */
function rulesOf(css) {
  const rules = [];
  let depth = 0,start = 0,open;
  for (const {0:sign,index} of css.matchAll(OPAQUE)) {
    if (sign === '{' && !depth++) open = index;
    else if (sign === ';' && !depth) start = index + 1;
    else if (sign === '}' && depth && !--depth) {
      rules.push({head:css.slice(start,open).replace(/\/\*[^]*?\*\//g,'').trim(),body:css.slice(open + 1,index)});
      start = index + 1;
    }
  }
  return rules;
}
function fits(root, selector) {
  if (/::(?:selection|highlight|-webkit-scrollbar)/.test(selector)) return false;
  // A rule for ::before fits when its element is there.
  try { return !!root.querySelector(selector.replace(STATE,'')); } catch { return false; }
}
function isAround(root, selector) {
  try { return [document.documentElement,root].some(element => element.matches(selector)); } catch { return false; }
}
function from(css, root) {
  return rulesOf(css).map(({head,body}) => {
    if (/^@font-face/i.test(head)) return `${head}{${body}}`;
    if (/^@(?:media|supports|container|layer)/i.test(head)) {
      const inside = from(body,root);
      return inside && `${head}{${inside}}`;
    }
    if (head.startsWith('@')) return '';
    if (fits(root,head)) return `${head}{${body}}`;
    // What stands around the part gives it only its values, such as the colors. The file has its own layout.
    const values = isAround(root,head) && [...body.matchAll(VALUE)].map(([,name,value]) => `${name}:${value.trim()}`).join(';');
    return values ? `:root{${values}}` : '';
  }).filter(Boolean).join('\n');
}
module.exports = root => [...document.querySelectorAll('style')].map(({textContent}) => from(textContent,root)).filter(Boolean).join('\n');
