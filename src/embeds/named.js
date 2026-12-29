// The files, quotes and links that stand in a text of the agent, without drawing it.
const {formatOf} = require('files/formats');
const lineOf = require('links/line');
const {RANGE} = require('embeds/markup');
// Most messages between two steps have none, and the Markdown of a long chat takes time.
const CAN_HAVE = /\]\(|<[a-z]|:\/\/|\]:/i,WEB = /^https?:/i,SCHEME = /^(?:[a-z][a-z\d+.-]*:|#|\/\/)/i;
const sentences = new Intl.Segmenter(undefined,{granularity:'sentence'});

const decode = address => {try {return decodeURIComponent(address)} catch {return address}};
const fileKind = path => formatOf(path)?.kind === 'picture' ? 'picture' : 'file';

/** The words of the agent around a link. */
function saidAt(link) {
  const block = link.closest('li,p,td,th,dd,h1,h2,h3,h4,h5,h6') ?? link,before = link.ownerDocument.createRange();
  before.setStart(block,0);
  before.setEndBefore(link);
  const at = before.toString().length;
  return [...sentences.segment(block.textContent)].findLast(({index}) => index <= at)?.segment.trim() ?? '';
}
function read(element) {
  const {path,words,frame} = element.dataset;
  if (path) {
    // A picture without a frame is a decoration.
    if (frame) return [];
    const [,file,first,last = first] = RANGE.exec(path) ?? [];
    return [file ? {kind:'quote',path:file,line:Number(first),last:Number(last)} : {kind:fileKind(path),path,words}];
  }
  const address = element.getAttribute('href');
  if (WEB.test(address)) return [{kind:'link',url:address,title:element.textContent.trim() || address,said:saidAt(element)}];
  const target = lineOf(decode(address));
  return SCHEME.test(target.path) || target.path.endsWith('/') ? [] : [{kind:fileKind(target.path),...target}];
}

/**
 * render: the HTML of an answer. Returns named(text): [{kind, path, line, last, words}] in the order of the text, and
 * {kind:'link', url, title, said} for a link of the web. kind: 'picture', 'file' or 'quote', which has the lines of a file.
 */
module.exports = render => function named(text) {
  if (!CAN_HAVE.test(text)) return [];
  // Nothing of this document loads or runs.
  const page = new DOMParser().parseFromString(render(text),'text/html');
  return [...page.querySelectorAll('.reply-embed[data-embed=file],a[href]')].flatMap(read);
};
