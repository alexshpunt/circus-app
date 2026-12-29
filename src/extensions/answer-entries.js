// What extensions draw in the text of an answer for the data in the history of the chat, such as a spoken message. Each
// entry stands where the answer was when the entry came.

/** entries(type): [{id, time, data}] of the chat. fail(own, error): an extension could not draw. follow: the height of the chat changed. */
module.exports = function createAnswerEntries({fail,entries,follow}) {
  const drawers = new Map();
  let shown = '';
  const all = () => [...drawers].flatMap(([type,{shows = () => true}]) => entries(type).filter(shows).map(entry => ({...entry,type})));
  function drawIn(box) {
    const [type,id] = [box.dataset.type,box.dataset.entry].map(decodeURIComponent),drawer = drawers.get(type),entry = drawer && entries(type).find(one => one.id === id);
    if (!entry) return;
    try { drawer.draw(box,entry); } catch (error) { fail(drawer.own,error); }
  }
  function update(type) {
    for (const box of document.querySelectorAll('.answer-entry')) if (decodeURIComponent(box.dataset.type) === type) drawIn(box);
    follow();
  }
  return {
    /** shows(entry): whether it has a place now. */
    add(own, type, draw, shows) {
      if (drawers.has(type)) throw new Error(`Another extension already draws entries of the type "${type}".`);
      drawers.set(type,{own,draw,shows});
      return {update:() => update(type),remove:() => drawers.delete(type)};
    },
    /** Whether the answers need another place since the last call. */
    hasNew() {
      const before = shown;
      shown = all().map(({id}) => id).join(' ');
      return shown !== before;
    },
    /** The rows of a turn, see chat.js. from, to: its time. */
    rows:(from, to) => all().filter(({time}) => time >= from && time < to).map(({type,id,time}) => ({kind:'assistant',id:'x' + id,timestamp:time,
      html:`<div class="answer-entry" data-type="${encodeURIComponent(type)}" data-entry="${encodeURIComponent(id)}"></div>`})),
    /** Draws the places in the row of a turn that have nothing yet. */
    paint(row) {
      for (const box of row.querySelectorAll('.answer-entry:empty')) drawIn(box);
    }
  };
};
