// What the user types into the address field of a real browser, and how the field shows an address.
const SEARCH = 'https://www.google.com/search?q=';
const LOCAL = /^(localhost|\d+\.\d+\.\d+\.\d+|\[[\da-f:]+\])([:/?#]|$)/i;
const HOST = /^([^\s/?#]+\.[^\s/?#.]+|[^\s/?#:]+:\d+)([:/?#]|$)/;

const searchUrl = text => SEARCH + encodeURIComponent(text.trim());
// Words without a dot are a search. A server on this computer has no certificate, so it gets http.
function urlOf(text) {
  const plain = text.trim();
  const address = /^https?:\/\/\S+$/i.test(plain) ? plain : LOCAL.test(plain) ? 'http://' + plain : HOST.test(plain) ? 'https://' + plain : '';
  // The full form, as the page itself reports it.
  return URL.canParse(address) ? new URL(address).href : searchUrl(plain);
}
const shownUrl = url => url === 'about:blank' ? '' : url.replace(/^https:\/\//,'').replace(/^([^/]+)\/$/,'$1');
/** For a list, not for the field: with the letters of other alphabets in place of their codes. */
function readableUrl(url) {
  const shown = shownUrl(url);
  try { return decodeURI(shown); } catch { return shown; }
}
// A page is the same at each of its anchors. An address after #/ is a page of its own.
const pageName = url => url.replace(/#(?![/!]).*$/,'');
module.exports = {urlOf,searchUrl,shownUrl,readableUrl,pageName};
