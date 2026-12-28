// Runs inside a web page. Describes an element or a selected text so that it can be found again after a reload.
// A page can change: a place whose text is gone gives nothing, not a false mark.
const {offsetOf,rangeIn} = require('annotations/text');

module.exports = function createAnchors() {
  const START = 80; // characters that tell two elements apart
  const plain = text => text.replace(/\s+/g,' ').trim();
  const alone = (root,selector) => root.querySelectorAll(selector).length === 1;

  function nameIn(element) {
    const same = [...element.parentNode.children].filter(each => each.localName === element.localName);
    return CSS.escape(element.localName) + (same.length > 1 ? `:nth-of-type(${same.indexOf(element) + 1})` : '');
  }
  // One selector for the document and one for each shadow tree on the way.
  function selectorsOf(element) {
    const root = element.getRootNode(),steps = [];
    for (let node = element; node; node = node.parentElement) {
      const id = node.id && '#' + CSS.escape(node.id);
      if (id && alone(root,id)) {
        steps.unshift(id);
        break;
      }
      steps.unshift(node.parentNode === document ? node.localName : nameIn(node));
    }
    return [...(root.host ? selectorsOf(root.host) : []),steps.join(' > ')];
  }
  const lookUp = selectors => selectors.reduce((found,selector,i) => (i ? found?.shadowRoot : document)?.querySelector(selector),null);

  const factsOf = element => ({tag:element.localName,text:plain(element.textContent).slice(0,START),source:element.currentSrc || ''});
  const placeOf = element => ({element:true,css:selectorsOf(element),...factsOf(element)});
  function elementAt(place) {
    const fits = element => {
      const facts = factsOf(element);
      return ['tag','text','source'].every(name => facts[name] === place[name]);
    };
    const own = lookUp(place.css);
    if (own && fits(own)) return own;
    if (!place.text && !place.source) return null;
    const others = [...document.getElementsByTagName(place.tag)].filter(fits);
    return others.length === 1 ? others[0] : null;
  }

  function textPlaceOf(range) {
    const node = range.commonAncestorContainer,around = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    const start = offsetOf(around,range.startContainer,range.startOffset);
    return {css:selectorsOf(around),words:range.toString(),start,before:around.textContent.slice(Math.max(0,start - START),start)};
  }
  function textAt({css,words,start,before}) {
    for (const around of new Set([lookUp(css),document.body])) {
      const text = around?.textContent ?? '';
      let best = -1,cost = Infinity;
      for (let at = text.indexOf(words); at >= 0; at = text.indexOf(words,at + 1)) {
        const own = Math.abs(at - start) + (text.slice(0,at).endsWith(before) ? 0 : text.length);
        if (own < cost) [best,cost] = [at,own];
      }
      if (best >= 0) return rangeIn(around,best,best + words.length);
    }
    return null;
  }
  return {placeOf,textPlaceOf,find:place => place.element ? elementAt(place) : textAt(place)};
};
