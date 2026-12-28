// Copy for one block of a Markdown text. A code block gives its code, a table gives its Markdown, both as they were written.
// A quote in an answer gives its Markdown without the signs of the quote.
const css = `
pre:has(>.copy-block) {position:relative}
.md pre:has(>.copy-block) {padding-right:38px}
/* The gaps above and at the side are the same, and the icon is level with the first line. */
.copy-block {flex:none;width:26.4px;height:26.4px;user-select:none}
pre>.copy-block {position:absolute;top:6px;right:6px}
/* The button stands next to the table, so that the columns keep their alignment. A quote has it there too. */
.copy-quote {display:flex;align-items:flex-start;gap:4px;margin-block:0 .65em}
.md .copy-quote>blockquote {min-width:0;margin:0}
.copy-table {display:flex;align-items:flex-start;gap:4px;margin-block:8px}
:is(.reply.md,.response) .copy-table>table {margin:0}
`;

// A table in a list or in a quote has the signs of its parent before each line.
function sourceOf({map:[from,to],level}, source) {
  const lines = source.split('\n').slice(from,to);
  if (!level) return lines.join('\n');
  return lines.map((line,i) => line.replace(i ? /^[\s>]+/ : /^(?:[\s>]|[-+*]\s|\d+[.)]\s)+/,'')).join('\n');
}

/** Gives each code block and table of this Markdown engine a Copy button. withQuotes: each quote too, but not one in another. */
function addTo(md, icon, {withQuotes = false} = {}) {
  const button = title => `<button type="button" class="iconbtn copy-block" title="${title}">${icon}</button>`;
  const {rules} = md.renderer;
  md.core.ruler.push('source',({env,src}) => {env.source = src});
  for (const name of ['fence','code_block']) {
    const plain = rules[name];
    // Inside the block the button moves no other element, so saved places of comments stay right.
    rules[name] = (...args) => plain(...args).replace(/<\/pre>\s*$/,end => button('Copy code') + end);
  }
  rules.table_open = (tokens,i,options,env,renderer) =>
    `<div class="copy-table" data-source="${md.utils.escapeHtml(sourceOf(tokens[i],env.source))}">` + renderer.renderToken(tokens,i,options);
  rules.table_close = () => `</table>${button('Copy table as Markdown')}</div>\n`;
  if (!withQuotes) return;
  md.core.ruler.push('quotes',({tokens}) => {
    let depth = 0,start;
    // A quote of only a table or code has the Copy of that block.
    const hasWords = (from,to) => tokens.slice(from + 1,to).some(({type,level}) => level === tokens[from].level + 1 && !/^(table_|fence|code_block)/.test(type));
    tokens.forEach(({type},i) => {
      if (type === 'blockquote_open' && !depth++) start = i;
      if (type === 'blockquote_close' && !--depth) tokens[start].meta = tokens[i].meta = {isOuter:hasWords(start,i)};
    });
  });
  rules.blockquote_open = (tokens,i,options,env,renderer) => {
    const html = renderer.renderToken(tokens,i,options);
    if (!tokens[i].meta?.isOuter) return html;
    const source = sourceOf({...tokens[i],level:0},env.source).split('\n').map(line => line.replace(/^.*?>[ \t]?/,(sign,at) => /^(?:\s|[-+*]\s|\d+[.)]\s)*>/.test(sign) ? '' : sign)).join('\n').trim();
    return `<div class="copy-quote" data-source="${md.utils.escapeHtml(source)}">` + html;
  };
  rules.blockquote_close = (tokens,i,options,env,renderer) =>
    renderer.renderToken(tokens,i,options) + (tokens[i].meta?.isOuter ? `${button('Copy the quote')}</div>\n` : '');
}

function textOf(button) {
  const holder = button.parentElement.closest('.copy-table,.copy-quote,pre');
  return holder.dataset.source !== undefined ? holder.dataset.source : button.closest('pre').querySelector('code').textContent.replace(/\n$/,'');
}

/** One listener for all blocks, also for those that come later. */
function watch(root, copy) {
  root.addEventListener('click',event => {
    const button = event.target.closest('.copy-block');
    // While the user picks an element for a comment, a press only picks.
    if (button && !event.defaultPrevented) copy(textOf(button));
  });
}

module.exports = {css,addTo,watch};
