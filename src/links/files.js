// Files that the agent names in the chat: a press on a link opens the file in Files, and the right button on a link, on
// a path in the text or on a step opens the menu of the file.
const lineOf = require('links/line');
const {nameOf} = require('links/names');
const OUTSIDE = /^[a-z][a-z\d+.-]+:/i;
const EDGES = /^[\s"'`([{<]+|[\s"'`)\]}>,;.!?]+$/g, SPACE = /[\s"'`,;()[\]{}<>|]/;
// A name with a folder or with an extension. The chat asks for the file itself only then. A full path can have spaces.
const LIKE_PATH = /^(?:~?[\p{L}\p{N}_@.+-]*[\\/]\S*|(?:~|[a-z]:)?[\\/].*\.\w+(?::\d+)*|[a-z]:[\\/]\S*|[\p{L}\p{N}_@.+-]*\.[a-z]\w{0,9}(?::\d+)*)$/iu;
const TEXT = /\.(md|markdown|txt|csv|tsv|json\w*|ya?ml|toml|ini|cfg|conf|env|log|html?|css|scss|less|svg|xml|sql|diff|patch|lock|[cm]?[jt]sx?|py\w?|rb|pl|php|lua|go|rs|java|kts?|swift|cs|csproj|sln|cpp|cc|c|hpp|h|m|mm|vue|svelte|astro|sh|bash|zsh|fish|ps1|bat|cmd|r|jl|ex|exs|erl|hs|clj|dart|gradle|tf|proto|graphql|drawio)$/i;

function fileLink(target) {
  const link = target.closest?.('a[href]:not([download])');
  const address = link && !link.isContentEditable && link.getAttribute('href');
  return address && !OUTSIDE.test(lineOf(address).path) && !/^(#|\/\/)/.test(address) ? link : null;
}
function nameOfLink(link) {
  // #L12 names a line, as in a link to GitHub.
  const address = link.getAttribute('href').replace(/#L(\d+)(?:-L?\d+)?$/,':$1').split('#')[0];
  try {return decodeURIComponent(address)} catch {return address}
}
// The word under the pointer, up to the next space or quote.
function wordAt(x,y) {
  const {startContainer:node,startOffset:at} = document.caretRangeFromPoint(x,y) ?? {};
  if (node?.nodeType !== Node.TEXT_NODE) return '';
  const {data} = node;
  let from = at,to = at;
  while (from > 0 && !SPACE.test(data[from - 1])) from--;
  while (to < data.length && !SPACE.test(data[to])) to++;
  return data.slice(from,to);
}
/** What the text under the pointer calls a file: the most exact name first. */
function namesAt(event) {
  const named = event.target.closest('[data-path]')?.dataset.path;
  if (named) return [named];
  const code = event.target.closest('code')?.textContent.trim();
  const word = wordAt(event.clientX,event.clientY).replace(EDGES,'');
  return [...new Set([code,word])].filter(name => name && name.length < 400 && (name === word || !name.includes('\n')) && LIKE_PATH.test(name));
}

/**
 * The files that a text names. find(name) resolves with the target of the menu, or with nothing when there is no such file.
 * open(target) shows it in Files. The result does the same for a list of names and for a folder.
 */
function createNamed({openWith,open,find}) {
  const kindOf = path => TEXT.test(path) || !/\.\w+$/.test(path) ? 'code' : 'other';
  return {
    async find(names) {
      for (const name of names) {
        const found = await find(name);
        if (found) return {name:nameOf(found.path),kind:kindOf(found.path),...found};
      }
    },
    open:target => target.folder ? openWith.openChosen(target) : open(target),
    menu:(target, place) => openWith.menu(place,target)
  };
}

/** The links in these boxes, see createNamed(). */
function startFileLinks({boxes,toast,...options}) {
  const named = createNamed(options);
  const missing = link => toast(`No file ${nameOfLink(link)}`);
  const failed = error => toast(error.message);
  let asked;

  async function openMenu(event,anchor,names,link) {
    const point = event.button === 2 && {x:event.clientX,y:event.clientY};
    const mine = asked = {};
    const target = await named.find(names);
    // A later press has its own answer.
    if (mine !== asked) return;
    if (target) named.menu(target,{anchor,point});
    else if (link) missing(link);
  }
  function showMenu(event) {
    if (event.defaultPrevented) return;
    const link = fileLink(event.target),names = link ? [nameOfLink(link)] : namesAt(event);
    if (!names.length || !link && event.target.closest('a[href]')) return;
    event.preventDefault();
    openMenu(event,link ?? event.target,names,link).catch(failed);
  }
  async function follow(event) {
    const link = !event.defaultPrevented && fileLink(event.target);
    if (!link) return;
    event.preventDefault();
    try {
      const target = await named.find([nameOfLink(link)]);
      if (target) named.open(target);
      else missing(link);
    } catch (error) {
      failed(error);
    }
  }
  for (const box of boxes) {
    box.addEventListener('contextmenu',showMenu);
    box.addEventListener('click',follow);
  }
}
module.exports = Object.assign(startFileLinks,{createNamed});
