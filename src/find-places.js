// The places of a text in elements. A place can begin in one element and end in another, such as a bold word. So the
// texts of a block are one line. Also runs inside a web page, see live-page/source.js.
// Text in these stays in the line of the text around it.
const INLINE = ':not(a,abbr,b,bdi,code,del,em,i,kbd,mark,s,small,span,strong,sub,sup,u)';

/** Calls take(text, nodes) for each line in the element. nodes: [{node, start}]. isWanted(parent): whether its text counts. */
function eachLine(home, isWanted, take) {
  const walk = document.createTreeWalker(home,NodeFilter.SHOW_TEXT);
  let block,nodes = [];
  function end() {
    if (nodes.length) take(nodes.map(({node}) => node.data).join(''),nodes);
    nodes = [];
  }
  for (let node; (node = walk.nextNode());) {
    const parent = node.parentElement;
    if (!node.data || parent.closest('button,time,style,script') || !isWanted(parent)) continue;
    const own = parent.closest(INLINE);
    if (own !== block) end();
    block = own;
    const previous = nodes.at(-1);
    nodes.push({node,start:previous ? previous.start+previous.node.data.length : 0});
  }
  end();
}

/** The ranges of the places in their order. */
function placesIn(home, pattern, isWanted = () => true) {
  const found = [];
  eachLine(home,isWanted,(text, nodes) => {
    const at = index => {
      const own = nodes.findLast(({start}) => start <= index);
      return [own.node,index-own.start];
    };
    for (const {0:hit,index} of text.matchAll(pattern)) {
      if (!hit) continue;
      const range = document.createRange(),[end,offset] = at(index+hit.length-1);
      range.setStart(...at(index));
      range.setEnd(end,offset+1);
      found.push(range);
    }
  });
  return found;
}
function linesIn(home, isWanted = () => true) {
  const lines = [];
  // A text in "pre" has several lines in one block.
  eachLine(home,isWanted,text => {for (const line of text.split('\n')) if (line.trim()) lines.push(line.trim())});
  return lines;
}
/** Opens the folded blocks around a place. */
function unfold(range) {
  for (let node = range.startContainer.parentElement; node; node = node.parentElement) if (node.localName === 'details') node.open = true;
}
module.exports = {placesIn,linesIn,unfold};
