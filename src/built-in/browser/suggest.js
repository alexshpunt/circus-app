// Which visited pages fit the typed text, and in which order. The real history and the sample use the same rules.
const DAY = 24 * 60 * 60 * 1000;
/** A visit of so long ago counts half as much as one of now. */
const HALF = 7 * DAY;
/** How much more a page counts when its site starts with the typed text. */
const AT_START = 4;
const SHOWN = 8;
/** So many bookmarks stand above the visited pages. More of them take their place among the others. */
const SAVED_FIRST = 4;
/** Visits of a site after which the field completes its address. */
const OFTEN = 3;

const PREFIX = /^(https?:\/\/)?(www\.)?/i;
/** Splits a typed address into its start, which no site is found by, and the rest. */
function splitTyped(text) {
  const [start] = text.match(PREFIX);
  return {start,rest:text.slice(start.length)};
}
const wordsOf = text => text.replace(/^https?:\/\//i,'').toLowerCase().split(/\s+/).filter(Boolean);
const siteOf = url => new URL(url).host.replace(/^www\./,'');
/** The text that the search looks through. */
const searchText = (address, title) => `${address}\n${title}`.toLowerCase();

const weigh = ({count,last}, now) => count / (1 + Math.max(0,now - last) / HALF);
/** A page without a title gets its whole address as the title, and the secret with it. Such a title is none. */
function cleanTitle(url, title) {
  const name = title.trim(),plain = name.replace(/^https?:\/\//i,''),[host] = plain.split(/[/?#]/);
  return host !== plain && URL.canParse('http://' + host) && siteOf('http://' + host) === siteOf(url) ? '' : name;
}
/**
 * pages: [{url, title, site, count, last}] that have all the words. saved: the bookmarks that have them, also with page,
 * the address of the same page in the history. A bookmark takes the place of this page and has isSaved.
 */
function rank(pages, saved, text, now) {
  const {rest} = splitTyped(text.toLowerCase().trim());
  const score = page => weigh(page,now) * (rest && page.site.startsWith(rest) ? AT_START : 1);
  const taken = new Set(saved.map(({page}) => page));
  const sorted = [...saved.map(page => ({...page,isSaved:true})),...pages.filter(({url}) => !taken.has(url))]
    .map(page => ({page,score:score(page)})).sort((a,b) => b.score - a.score).map(({page}) => page);
  const first = sorted.filter(({isSaved}) => isSaved).slice(0,SAVED_FIRST);
  return [...first,...sorted.filter(page => !first.includes(page))].slice(0,SHOWN);
}
/** sites: [{site, url, count}] that start with the typed text. Returns the one to complete, if the user is there often. */
function complete(sites, text) {
  const {rest} = splitTyped(text);
  if (!rest || /\s/.test(rest)) return null;
  const best = sites.filter(({count}) => count >= OFTEN).sort((a,b) => b.count - a.count || a.site.length - b.site.length)[0];
  return best ? {text:text + best.site.slice(rest.length),url:new URL(best.url).origin + '/'} : null;
}
module.exports = {DAY,HALF,AT_START,rank,complete,splitTyped,wordsOf,siteOf,searchText,cleanTitle};
