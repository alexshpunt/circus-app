// What extensions put below a message, next to its buttons, such as a reaction.

/** fail(own, error): an extension could not draw. */
module.exports = function createFooters({fail}) {
  const drawers = new Set(),answers = new Map();
  const escape = text => text.replaceAll('&','&amp;').replaceAll('"','&quot;');

  function drawIn(box, {own,draw}) {
    let part = [...box.children].find(one => one.dataset.extension === own.extension.name);
    if (!part) {
      part = document.createElement('span');
      part.dataset.extension = own.extension.name;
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
        for (const box of boxes()) for (const part of [...box.children]) if (part.dataset.extension === own.extension.name) part.remove();
      }};
    },
    /** The HTML of the place below an answer. ids: of the texts in it. */
    markup(ids, text) {
      const key = ids.join(' ');
      answers.set(key,{ids,isUser:false,text});
      return ids.length ? `<span class="message-footer" data-message="${escape(key)}"></span>` : '';
    },
    /** Draws the places in the row of a turn. id: of the message of the user, once the agent has it. */
    paint(row, {messageId,user}) {
      for (const box of row.querySelectorAll('.message-footer')) {
        const {message} = box.dataset;
        box.message = message ? answers.get(message) : messageId && {ids:[messageId],isUser:true,text:user};
        if (box.message) for (const drawer of drawers) drawIn(box,drawer);
      }
    }
  };
};
