// Runs inside a web page (source.js). Finds the places of a text for the search of the side panel and lights them up.
const {placesIn,linesIn,unfold} = require('find-places');
const MOST = 20000; // lines of a page that go to the app
const LOOK = '::highlight(circus-found) {background:#ffe39a;color:#393530} ::highlight(circus-found-now) {background:#ff9d3c;color:#2b2118}';

/** Returns take({number, pattern}), take({number, read}), take({show: index, stays}) and take({clear}). */
module.exports = function createFind({send}) {
  let ranges = [],isStyled = false;
  const isWanted = parent => !parent.closest('noscript,template,head') && parent.checkVisibility();
  function addLook() {
    if (isStyled) return;
    isStyled = true;
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(LOOK);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets,sheet];
  }
  function paint(range) {
    const now = new Highlight(...range ? [range] : []);
    now.priority = 1;
    CSS.highlights.set('circus-found',new Highlight(...ranges));
    CSS.highlights.set('circus-found-now',now);
  }
  return ({number,pattern,read,show,stays,clear}) => {
    if (read) send({searched:{number,lines:linesIn(document.body,isWanted).slice(0,MOST)}});
    if (pattern || clear) {
      if (pattern) addLook();
      ranges = pattern ? placesIn(document.body,new RegExp(pattern,'gi'),isWanted) : [];
      paint();
      if (pattern) send({searched:{number,count:ranges.length}});
    }
    if (show === undefined) return;
    const range = ranges[show];
    paint(range);
    if (!range || stays) return;
    unfold(range);
    const at = range.getBoundingClientRect();
    if (at.top < 8 || at.bottom > innerHeight-8) range.startContainer.parentElement.scrollIntoView({block:'center',inline:'nearest'});
  };
};
