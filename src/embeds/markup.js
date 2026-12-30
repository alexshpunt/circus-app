// HTML, pictures and files in an answer of the agent, as markup. The text of an agent can come from anywhere, such as a web
// page that it read, and the page of the chat can start agents. So the text gets only plain tags, checked by DOMPurify.
// Everything with styles, scripts or fields goes into a frame of its own (page.js).
const purify = require('dompurify');
const {isClosed} = require('extensions/blocks');
const readHtml = require('embeds/read-html');
const lineOf = require('links/line');
const {createCache} = require('embeds/memory');

const PLAIN = new Set(('a abbr b blockquote br caption center code col colgroup dd del details dfn div dl dt em figcaption figure h1 h2 h3 h4 h5 h6 hr i ins ' +
  'kbd li mark ol p pre q rp rt ruby s samp small span strong sub summary sup table tbody td tfoot th thead tr u ul var').split(' '));
const MEDIA = new Set(['img','video','audio','source','embed','iframe']),EMPTY = new Set(['picture','track']);
const TAG = /<!--[\s\S]*?-->|<\/?([a-z][\w-]*)(?:"[^"]*"|'[^']*'|[^'">])*>/gi;
// What only a page of its own can show.
const NEEDS_PAGE = /<(?:!doctype|html|head|body|form|style|script|svg|canvas|button|input|select|textarea|link|object|dialog|fieldset)\b|<[a-z][^>]*\s(?:style|class|on\w+)\s*=/i;
const PAGE_START = /^<(?:(!doctype)\s+html|(html|form|svg|style|script|canvas|button|fieldset|div|section|article|main|header|nav|figure|table|p|ul)\b)/i;
// Without their end these are still a page, such as while the agent writes.
const ALWAYS_PAGE = /^(html|form|svg|style|script)$/i;
const LIVE = /^html\s+live(?:\s+(.*))?$/i;
const WEB = /^(?:https?:)?\/\//i,SCHEME = /^[a-z][a-z\d+.-]+:/i;
// A name of a file with a line, such as notes.md:12, looks like a scheme.
const ADDRESS = /^(?:(?:https?|mailto):|[^a-z]|[\w+.-]*(?:[^\w+.:-]|$)|[\w+.-]*\.\w+:\d)/i;
// A file inside of the message, see given.js.
const GIVEN = 'content:';
const RULES = {ALLOWED_TAGS:[...PLAIN,'i'],ALLOWED_ATTR:['href','title','open','colspan','rowspan','align','start','target','rel','data-kept'],
  ALLOW_DATA_ATTR:false,ALLOW_ARIA_ATTR:false,ALLOWED_URI_REGEXP:ADDRESS};
const SECRET = Math.random().toString(36).slice(2);
const KEPT = new RegExp('<(\\w+) data-kept="' + SECRET + '-(\\d+)">(</\\1>)?','g');

const decode = address => {try {return decodeURIComponent(address)} catch {return address}};
const isFile = address => !!address && !address.startsWith('#') && !WEB.test(address) && !SCHEME.test(lineOf(address).path);

/** The markup of a place that index.js fills. facts: what to show there. */
function placeOf(tag,facts,escape) {
  const data = Object.entries(facts).filter(([,value]) => value).map(([name,value]) => ` data-${name}="${escape(String(value))}"`);
  return `<${tag} class="reply-block reply-embed"${data.join('')}></${tag}>`;
}

const hasHtml = ({type,content,children}) => type === 'html_block' || type === 'html_inline' && !/^<br\s*\/?>$/i.test(content) || children?.some(hasHtml);
/** The blocks of the answer. A tag that goes over several of them, such as <details>, holds them together. */
function partsOf(tokens) {
  const parts = [];
  let part = [],depth = 0,open = 0;
  for (const token of tokens) {
    part.push(token);
    depth += token.nesting;
    if (depth) continue;
    if (token.type === 'html_block') for (const [tag,name] of token.content.matchAll(TAG)) {
      if (!PLAIN.has(name?.toLowerCase()) || /^(br|hr|col)$/i.test(name)) continue;
      open = Math.max(0,open + (tag.startsWith('</') ? -1 : 1));
    }
    if (open) continue;
    parts.push(part);
    part = [];
  }
  return part.length ? [...parts,part] : parts;
}

/** Gives this Markdown engine everything that an answer can have. */
module.exports = function addTo(md) {
  const {escapeHtml:escape} = md.utils,{rules} = md.renderer,plain = {...rules};
  /** The markup without ours. The engine has no rule for a tag that it draws as it is. */
  const drawPlain = (type,[tokens,i,options,env,engine]) => plain[type]?.(tokens,i,options,env,engine) ?? engine.renderToken(tokens,i,options);
  // Our own markup waits outside while DOMPurify reads the text. A place in a paragraph is a span.
  function keep(env,html,tag = 'div') {
    if (!env.kept) return html;
    return `<${tag} data-kept="${SECRET}-${env.kept.push(html) - 1}"></${tag}>`;
  }
  const embed = (env,facts,tag) => keep(env,placeOf(tag,facts,escape),tag);
  // The box around a table or a quote and its Copy, see copy-block.js.
  const holderOf = (env,html) => env.kept ? html.replace(/^<div [^>]*>/,open => keep(env,open).replace('</div>','')) : html;
  const buttonOf = (env,html) => env.kept ? html.replace(/<button[\s\S]*<\/button>/,button => keep(env,button,'span')) : html;
  function pageOf(env,content,isOpen,facts = {}) {
    return embed(env,isOpen ? {embed:'page',open:'true'} : {embed:'page',html:content,...facts},'div');
  }

  function fromTag(env,text) {
    const {name,attributes = {}} = readHtml(text).elements.find(({name}) => MEDIA.has(name)) ?? {};
    const address = attributes.src?.trim(),words = attributes.alt || attributes.title || '';
    if (!address) return '';
    // A picture without a frame is a part of the text, such as a GIF.
    const frame = name === 'img' && attributes.frame?.trim().toLowerCase() === 'none' && 'none';
    if (isFile(address)) return embed(env,{embed:'file',path:decode(address),words,frame,width:parseInt(attributes.width),height:parseInt(attributes.height)},'span');
    return pictureOf(env,address,words,frame);
  }
  // A picture of the web stays a link, so an answer calls no server.
  function pictureOf(env,address,words,frame) {
    if (/^data:image\/(png|jpeg|gif|webp);/i.test(address)) return embed(env,{embed:'data',path:address,words,frame},'span');
    return WEB.test(address) ? `<a href="${escape(address)}" target="_blank" rel="noopener noreferrer">${escape(words || address)}</a>` : escape(words || address);
  }
  // A name in angle brackets, such as Vec<String>, is a text.
  const tagsOf = (env,html) => html.replace(TAG,(tag,name) => {
    if (!name) return '';
    const known = name.toLowerCase();
    if (MEDIA.has(known)) return tag.startsWith('</') ? '' : fromTag(env,tag);
    return EMPTY.has(known) ? '' : PLAIN.has(known) ? tag : escape(tag);
  });

  md.block.ruler.before('html_block','page',(state,start,last,silent) => {
    const from = state.bMarks[start] + state.tShift[start];
    if (state.sCount[start] - state.blkIndent >= 4 || state.src[from] !== '<') return false;
    const [,doctype,tag = doctype && 'html'] = PAGE_START.exec(state.src.slice(from,from + 40)) ?? [];
    if (!tag) return false;
    const steps = new RegExp('<(/?)' + tag + '\\b[^>]*?(/?)>','gi');
    let depth = 0,isDone = false,next = start;
    // From the end of the element to the next empty line, as in a block of HTML.
    for (; next < last && !(isDone && state.isEmpty(next)); next++) {
      const line = state.src.slice(state.bMarks[next],state.eMarks[next]);
      for (const [,end,own] of line.matchAll(steps)) if (!own) depth += end ? -1 : 1;
      isDone ||= depth <= 0 && (next > start || !doctype);
    }
    const content = state.getLines(start,next,state.blkIndent,true);
    if (!isDone && !ALWAYS_PAGE.test(tag) || !NEEDS_PAGE.test(content)) return false;
    if (silent) return true;
    const token = state.push('page','',0);
    Object.assign(token,{content,map:[start,next],meta:{isOpen:!isDone}});
    state.line = next;
    return true;
  },{alt:['paragraph','blockquote']});

  Object.assign(rules,{
    page:(tokens,i,options,env) => pageOf(env,tokens[i].content,tokens[i].meta.isOpen),
    html_inline:(tokens,i,options,env) => /^<br\s*\/?>$/i.test(tokens[i].content) ? '<br>' : tagsOf(env,tokens[i].content),
    html_block:(tokens,i,options,env) => NEEDS_PAGE.test(tokens[i].content) ? pageOf(env,tokens[i].content) : tagsOf(env,tokens[i].content),
    image(tokens,i,options,env,engine) {
      const address = tokens[i].attrGet('src'),words = tokens[i].content;
      if (isFile(address)) return embed(env,{embed:'file',path:decode(address),words},'span');
      if (address?.startsWith(GIVEN)) return embed(env,{embed:'given',path:decode(address),words},'span');
      return SCHEME.test(address) && !/^attachment:/.test(address) || WEB.test(address) ? pictureOf(env,address,words) : keep(env,plain.image(tokens,i,options,env,engine),'span');
    },
    fence(tokens,i,options,env,engine) {
      const token = tokens[i],live = LIVE.exec(token.info.trim());
      if (!live) return keep(env,plain.fence(tokens,i,options,env,engine));
      const {src,height} = Object.fromEntries([...(live[1] ?? '').matchAll(/(\w+)=(?:"([^"]*)"|(\S+))/g)].map(([,name,quoted,word]) => [name,quoted ?? word]));
      if (!isClosed(token,env.answer)) return pageOf(env,'',true);
      return src ? embed(env,{embed:'file',path:src,height:parseInt(height)},'div') : pageOf(env,token.content,false,{height:parseInt(height)});
    },
    code_block:(tokens,i,options,env,engine) => keep(env,plain.code_block(tokens,i,options,env,engine)),
    table_open:(...args) => holderOf(args[3],drawPlain('table_open',args)),
    blockquote_open:(...args) => holderOf(args[3],drawPlain('blockquote_open',args)),
    table_close:(...args) => buttonOf(args[3],drawPlain('table_close',args)),
    blockquote_close:(...args) => buttonOf(args[3],drawPlain('blockquote_close',args))
  });
  // The check of a long answer takes longer than all the rest, and most of the answer stays as it was with the last word.
  const checked = createCache({most:4_000_000,weigh:(clean,html) => clean.length + html.length});
  function check(html) {
    let clean = checked.get(html);
    if (clean === undefined) checked.set(html,clean = purify.sanitize(html,RULES));
    return clean;
  }
  /** The HTML of a whole answer. Only its parts with HTML get a check. */
  return function renderAnswer(text) {
    const whole = {answer:text};
    return partsOf(md.parse(text,whole)).map(tokens => {
      const env = {...whole,kept:tokens.some(hasHtml) ? [] : undefined},html = md.renderer.render(tokens,md.options,env);
      return env.kept ? check(html).replace(KEPT,(_,tag,number) => env.kept[number]) : html;
    }).join('');
  };
};
Object.assign(module.exports,{placeOf,GIVEN});
/** The lines of a file, such as src/pay.js:12-20. */
module.exports.RANGE = /^(.*\.\w+):(\d+)(?:-(\d+))?(?::\d+)?$/;
