// The order of a graph: what must end first stands left of what waits for it. No browser calls.

/** links: [{from, to}] with the keys of items. Returns {chains: [[column, …], …], loose: [key, …]}, each column with its keys. */
exports.arrange = (keys, links) => {
  const known = new Set(keys),after = new Map(keys.map(key => [key,[]])),before = new Map(keys.map(key => [key,[]]));
  const reaches = (from, to, seen = new Set()) => from === to || !seen.has(from) && !!seen.add(from) && after.get(from).some(key => reaches(key,to,seen));
  for (const {from,to} of links) {
    // Two epics can wait for each other through their tasks. A circle has no order, so its last link does not count.
    if (from === to || !known.has(from) || !known.has(to) || after.get(from).includes(to) || reaches(to,from)) continue;
    after.get(from).push(to);
    before.get(to).push(from);
  }
  const ranks = new Map(),rank = key => {
    if (!ranks.has(key)) ranks.set(key,Math.max(-1,...before.get(key).map(rank)) + 1);
    return ranks.get(key);
  };
  const seen = new Set(),chains = [],loose = [];
  for (const key of keys) {
    if (seen.has(key)) continue;
    const own = [key];
    seen.add(key);
    for (const one of own) for (const other of [...after.get(one),...before.get(one)]) if (!seen.has(other)) {
      seen.add(other);
      own.push(other);
    }
    if (own.length === 1) loose.push(key);
    else chains.push(columnsOf(own.sort((a, b) => keys.indexOf(a) - keys.indexOf(b)),rank,before));
  }
  return {chains,loose};
};

// All places are on a step of this size, so that cards stand in line. GAP: between cards. ROOM: the way of a line. APART: between milestones.
const STEP = exports.STEP = 12,GAP = 24,ROOM = 72,APART = 96;
const up = size => Math.ceil(size / STEP) * STEP;

/** Gives each node its place toX and toY. roots: the milestones. ties: [{from, to}] by the keys of nodes. size: {width, height} of the view. */
exports.place = (roots, ties, size) => {
  const blocks = roots.map(root => blockOf(root,ties));
  if (!blocks.length) return;
  const columns = Array.from({length:blocks.length},(_, at) => sheetOf(blocks,at + 1)),scale = ({width,height}) => Math.min(size.width / width,size.height / height);
  columns.reduce((best, one) => scale(one) > scale(best) * 1.05 ? one : best).put();
};
/** The blocks in so many columns, each block in the shortest one. */
function sheetOf(blocks, count) {
  const columns = Array.from({length:count},() => ({width:0,height:0,places:[]}));
  for (const block of blocks) {
    const column = columns.reduce((best, one) => one.height < best.height ? one : best);
    column.places.push([block,column.height]);
    column.height += block.height + APART;
    column.width = Math.max(column.width,block.width);
  }
  return {width:columns.reduce((sum, {width}) => sum + width + APART,-APART),height:Math.max(...columns.map(({height}) => height)) - APART,put() {
    let x = 0;
    for (const {width,places} of columns) {
      for (const [block,y] of places) block.put(x,y);
      x += width + APART;
    }
  }};
}
const keysIn = node => [node.key,...node.inside.flatMap(keysIn)];
/** A node with all that belongs to it on its right side: {width, height, put(x, y)}. */
function blockOf(node, ties) {
  const width = up(node.width),height = up(node.height);
  if (!node.inside.length) return {width,height,put:(x, y) => Object.assign(node,{toX:x,toY:y})};
  // What waits for a task of an open epic stands behind the whole epic.
  const homes = new Map(node.inside.flatMap(one => keysIn(one).map(key => [key,one.key])));
  const blocks = new Map(node.inside.map(one => [one.key,blockOf(one,ties)])),{chains,loose} = exports.arrange([...blocks.keys()],ties.map(({from,to}) => ({from:homes.get(from),to:homes.get(to)})));
  const rows = [...chains.map(rowOf),...loose.map(key => blocks.get(key))],inside = {width:Math.max(...rows.map(row => row.width)),height:heightOf(rows)};
  function rowOf(columns) {
    const parts = columns.map(keys => keys.map(key => blocks.get(key))),widths = parts.map(part => Math.max(...part.map(one => one.width))),tall = Math.max(...parts.map(heightOf));
    return {width:widths.reduce((sum, one) => sum + one,0) + ROOM * (parts.length - 1),height:tall,put(x, y) {
      parts.forEach((part, at) => {
        stack(part,x,y + middle(tall,heightOf(part)));
        x += widths[at] + ROOM;
      });
    }};
  }
  const tall = Math.max(height,inside.height);
  return {width:width + ROOM + inside.width,height:tall,put(x, y) {
    Object.assign(node,{toX:x,toY:y + middle(tall,height)});
    stack(rows,x + width + ROOM,y + middle(tall,inside.height));
  }};
}
const heightOf = blocks => blocks.reduce((sum, {height}) => sum + height,0) + GAP * (blocks.length - 1);
const middle = (outer, inner) => Math.floor((outer - inner) / 2 / STEP) * STEP;
function stack(blocks, x, y) {
  for (const block of blocks) {
    block.put(x,y);
    y += block.height + GAP;
  }
}

/** Moves each node by {x, y} of moved, by its key, from its place in the order. What belongs to it goes along. home: where it stood without that. */
exports.move = (nodes, moved, by = {x:0,y:0}) => {
  for (const node of nodes) {
    const own = moved.get(node.key) ?? {x:0,y:0},whole = {x:by.x + own.x,y:by.y + own.y};
    node.home = {x:node.toX + by.x,y:node.toY + by.y};
    node.toX += whole.x;
    node.toY += whole.y;
    exports.move(node.inside,moved,whole);
  }
};

const middleOf = ({toX,toY,width,height}) => ({x:toX + width / 2,y:toY + height / 2});
/**
 * No node lies on another one after this. The first ones of the list keep their place, and each later one goes the shortest way
 * up, down, left or right to a free place. The nodes near the first one come first, so that a whole row can move on.
 */
exports.makeRoom = (first, others) => {
  const from = first.length && middleOf(first[0]),farness = node => {
    const {x,y} = middleOf(node);
    return Math.hypot(x - from.x,y - from.y);
  };
  const put = [];
  for (const node of [...first,...others.map(node => [farness(node),node]).sort(([a], [b]) => a - b).map(([,node]) => node)]) {
    const ways = [['toY','height',1,STEP],['toY','height',-1,STEP],['toX','width',1,GAP],['toX','width',-1,GAP]].map(way => freeOn(node,put,...way));
    Object.assign(node,ways.reduce((best, one) => one.by < best.by ? one : best).place);
    put.push(node);
  }
};
function freeOn(node, put, side, size, sign, gap) {
  const place = {toX:node.toX,toY:node.toY};
  for (;;) {
    const other = put.find(one => place.toX < one.toX + one.width + GAP && one.toX < place.toX + node.width + GAP && place.toY < one.toY + one.height + STEP && one.toY < place.toY + node.height + STEP);
    if (!other) return {place,by:Math.abs(place[side] - node[side])};
    place[side] = sign > 0 ? up(other[side] + other[size] + gap) : -up(node[size] + gap - other[side]);
  }
}

/** A task stands next to those that it waits for, so that few lines cross. */
function columnsOf(own, rank, before) {
  const columns = [],row = new Map();
  for (const key of own) (columns[rank(key)] ??= []).push(key);
  for (const column of columns) {
    const middle = new Map(column.map((key, at) => {
      const rows = before.get(key).map(other => row.get(other));
      return [key,rows.length ? rows.reduce((sum, one) => sum + one,0) / rows.length : at];
    }));
    column.sort((a, b) => middle.get(a) - middle.get(b)).forEach((key, at) => row.set(key,at));
  }
  return columns;
}
