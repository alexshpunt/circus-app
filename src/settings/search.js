// The search in the settings: the headings, fields and words of the pages, and the way to one of them. It reads the pages
// themselves, so a new setting is in it at once.
const {fits,quoteOf} = require('find-text');
// What a page does not show, shows only for a moment, or shows as a sample.
const SKIPPED = '[hidden],[aria-hidden],[role=alert],[role=status],dialog,style,script,svg,textarea,.example,.example-name small';
const PARTS = 'h2,h3,h4,label,legend,summary,button,p,dt,dd,li';
const IN_A_SENTENCE = 'a,b,code,em,kbd,strong';
const SHOWN_MS = 2000;

/** The texts of a page in their order: {element, text, block}. block: the heading above. */
function textsOf(box) {
  const parts = new Map(),ends = new Map(),walker = document.createTreeWalker(box,NodeFilter.SHOW_TEXT);
  for (let node; (node = walker.nextNode());) {
    const skipped = node.parentElement.closest(SKIPPED);
    if (!node.data.trim() || skipped && box.contains(skipped)) continue;
    const element = node.parentElement.closest(PARTS) ?? node.parentElement;
    // The name and the state of a row are two boxes without a space between their texts.
    const end = ends.get(element),gap = end && end !== node.parentElement && !node.parentElement.matches(IN_A_SENTENCE) && !end.matches(IN_A_SENTENCE);
    ends.set(element,node.parentElement);
    parts.set(element,(parts.get(element) ?? '') + (gap ? ' ' : '') + node.data);
  }
  let block = '';
  return [...parts].map(([element,raw]) => {
    const text = raw.replace(/\s+/g,' ').trim(),isHeading = element.matches('h3,h4');
    if (isHeading) block = text;
    return {element,text,block:isHeading ? '' : block};
  });
}
/**
 * The places of a page that have the words: {text, block, quote}. A word can also be in the name of the page or in the
 * heading, such as "codex login". Headings and fields come before the words around them.
 */
function hitsIn(box, name, words) {
  const seen = new Set();
  return textsOf(box)
    // The first heading is the name of the page, which has a row of its own.
    .filter(({element,text,block}) => !element.matches('h2') && words.some(word => fits(text,[word])) && fits(`${name} ${block} ${text}`,words))
    .sort((one,other) => one.element.matches('p') - other.element.matches('p'))
    .filter(({text,block}) => !seen.has(block+'\n'+text) && seen.add(block+'\n'+text))
    .map(({text,block}) => ({text,block,quote:quoteOf(text,words)}));
}
/** Scrolls to a place that hitsIn() gave and marks it for a moment. */
function reveal(box, {text,block}) {
  const found = textsOf(box).find(part => part.text === text && part.block === block);
  if (!found) return;
  const place = found.element.closest('.settings-row,label,li') ?? found.element;
  place.scrollIntoView({block:'center'});
  place.classList.add('settings-found');
  setTimeout(() => place.classList.remove('settings-found'),SHOWN_MS);
}
module.exports = {hitsIn,reveal};
