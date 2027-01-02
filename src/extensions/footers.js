// What extensions put below a message, next to its buttons, such as a reaction.

/** fail(own, error): an extension could not draw. */
module.exports = function createFooters({fail}) {
  const drawers = new Set(),answers = new Map();

  function drawIn(box, {own,draw}) {
    let part = [...box.children].find(one => one.dataset.footerOf === own.extension.name);
    if (!part) {
      part = document.createElement('span');
      part.dataset.footerOf = own.extension.name;
      box.append(part);
    }
    try { draw(part,box.message); } catch (error) { fail(own,error); }
  }
  const boxes = () => [...document.querySelectorAll('.message-footer')].filter(({message}) => message);
  return {
    add(own, draw) {
      const drawer = {own,draw};
      drawers.add(drawer);
      const update = () => {for (const box of boxes()) drawIn(box,drawer)};
      update();
      return {update,remove() {
        drawers.delete(drawer);
        for (const box of boxes()) for (const part of [...box.children]) if (part.dataset.footerOf === own.extension.name) part.remove();
      }};
    },
    /**
     * The HTML of the place below an answer. ids: of the texts in it. last: the words on which the agent stopped, once
     * they are there. firstId, lastId: of the first and the latest of these texts.
     */
    markup(ids, text, last, lastId, firstId) {
      const key = encodeURIComponent(ids.join(' '));
      answers.set(key,{ids,isUser:false,text,last,lastId,firstId});
      return ids.length ? `<span class="message-footer" data-message="${key}"></span>` : '';
    },
    /** Draws the places in the row of a turn. ids: of the message of the user, once the agent has it. text: its words. */
    paint(row, {ids,text}) {
      for (const box of row.querySelectorAll('.message-footer')) {
        const {message} = box.dataset;
        box.message = message ? answers.get(message) : ids.length && {ids,isUser:true,text};
        if (box.message) for (const drawer of drawers) drawIn(box,drawer);
      }
    }
  };
};
