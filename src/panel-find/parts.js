// What the search reads in a view of the side panel. Most of it is plain elements. A web page in a frame and a terminal
// draw their text elsewhere or only a part of it, so they register a part of their own.
const {placesIn,linesIn,unfold} = require('find-places');

/**
 * element: {read(), look(pattern), show(index), clear()}. read() gives the lines, look() the number of places. Both can be
 * promises. show(index, stays) goes to a place and marks it as the current one. stays: it only marks it again.
 */
const own = new WeakMap();
// part: {ranges, now}. All parts share the two highlights of the document.
const marks = new Map();

function paint() {
  const all = [...marks.values()],now = new Highlight(...all.flatMap(({now}) => now ? [now] : []));
  now.priority = 1;
  CSS.highlights.set('panel-found',new Highlight(...all.flatMap(({ranges}) => ranges)));
  CSS.highlights.set('panel-found-now',now);
}
function mark(part, ranges, now) {
  if (ranges.length) marks.set(part,{ranges,now});
  else if (!marks.delete(part)) return;
  paint();
}
/** The place comes into the middle, unless the user sees it already. */
function bring(range, view) {
  unfold(range);
  const element = range.startContainer.parentElement,box = view.getBoundingClientRect(),at = range.getBoundingClientRect();
  if (!at.height || at.top < box.top+8 || at.bottom > box.bottom-8 || at.left < box.left || at.right > box.right) element.scrollIntoView({block:'center',inline:'nearest'});
}
function register(element, part) {
  element.dataset.searchable = '';
  own.set(element,part);
}
/**
 * lines(): all lines of a list that draws only those on the screen. show(line, stays): brings one, and with `stays` only
 * finds it. Resolves with its element, or with nothing when it is not drawn.
 */
function registerLines(element, {lines,show}) {
  let places = [],pattern,run = 0;
  const part = {
    read:lines,
    look(next) {
      pattern = next;
      places = lines().flatMap((text, line) => [...text.matchAll(pattern)].map((_, nth) => ({line,nth})));
      return places.length;
    },
    async show(index, stays) {
      const mine = ++run,{line,nth} = places[index],row = await show(line,stays);
      if (mine !== run) return;
      mark(part,placesIn(element,pattern),row && placesIn(row,pattern)[nth]);
    },
    clear() {
      run++;
      places = [];
      mark(part,[]);
    }
  };
  register(element,part);
}

/** isOutside(node): belongs to a part of its own. */
function plainPart(view) {
  let ranges = [];
  const isWanted = parent => {
    const hidden = parent.closest('[hidden]'),apart = parent.closest('[data-searchable]');
    return !(hidden && hidden !== view && view.contains(hidden)) && !(apart && view.contains(apart));
  };
  const part = {
    read:() => linesIn(view,isWanted),
    look(pattern) {
      ranges = placesIn(view,pattern,isWanted);
      mark(part,ranges);
      return ranges.length;
    },
    show(index, stays) {
      mark(part,ranges,ranges[index]);
      if (!stays) bring(ranges[index],view);
    },
    /** Another part has the current place. */
    rest:() => mark(part,ranges),
    clear() {mark(part,ranges = [])}
  };
  return part;
}
function partsOf(view) {
  const apart = [view,...view.querySelectorAll('[data-searchable]')].filter(element => own.has(element));
  const isShown = element => {
    const hidden = element.closest('[hidden]');
    return !hidden || hidden === view || !view.contains(hidden);
  };
  return [plainPart(view),...apart.filter(isShown).map(element => own.get(element))];
}
/** All lines of a view. */
const readView = async view => (await Promise.all(partsOf(view).map(part => part.read()))).flat();
module.exports = {register,registerLines,partsOf,readView};
