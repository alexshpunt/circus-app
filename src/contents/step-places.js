// The places in the steps of the agent, for chat-places.js. A step stands in the chat and in History, with the same content.
// The page draws a step again and again while it runs, so a comment puts nothing into it: it only colors the words.

/** columns: {chat, history}. keepHistory(): draws History also while it is closed. rowFor(mark): the turn in the chat. openStep(step): shows its column and opens its work. */
module.exports = function createStepPlaces({columns:{chat,history},keepHistory,rowFor,openStep}) {
  const idOf = (mark,row,side) => `${side ? 'side' : 'inline'}-${row.number}-${mark.step}`;
  // The row has a clock and buttons, so the place of words counts from the start of the content.
  const contentOf = step => step.querySelector(':scope>.call-content,:scope>em');
  const words = (step,part) => step.querySelector(`:scope>summary>${part}`).textContent.trim();
  const shorten = text => text.length > 400 ? text.slice(0,400) + '…' : text;

  function placeOf(step) {
    const [,side,number,id] = step.id.match(/^(side|inline)-(-?\d+)-(.+)$/);
    const row = [...chat.children].find(row => row.number === Number(number));
    const title = step.matches('.thought') ? words(step,'strong') : shorten(words(step,'strong') + ' ' + words(step,'.argument'));
    return {turn:row.turn,step:id,side:side === 'side',title};
  }
  function find(mark,side = mark.side) {
    if (side && mark.side) keepHistory();
    const row = rowFor(mark),step = row && document.getElementById(idOf(mark,row,side));
    return step && (side ? history : chat).contains(step) ? step : undefined;
  }
  return {
    /** The content of the step with this node, and where it is. */
    at(node) {
      const step = node.closest('.call[id],.thought'),root = step && contentOf(step);
      return root?.contains(node) ? {root,place:placeOf(step)} : undefined;
    },
    /** A comment on the step itself, not on words in it. */
    whole(step) {
      const place = placeOf(step);
      return {...place,quote:step.matches('.thought') ? shorten(words(step,'.argument')) : place.title,whole:true};
    },
    contentOf(mark,side) {
      const step = find(mark,side);
      return step && contentOf(step);
    },
    /** The name of the step and what it worked on. The time stands between them. */
    rowRanges(mark,side) {
      const step = find(mark,side);
      return step ? ['strong','.argument'].map(part => {
        const range = new Range();
        range.selectNodeContents(step.querySelector(`:scope>summary>${part}`));
        return range;
      }) : [];
    },
    /** Opens all that hides these words. */
    open(mark,range) {
      const step = find(mark);
      openStep(step);
      if (mark.whole) return;
      for (let fold = range.startContainer.parentElement.closest('details'); step.contains(fold); fold = fold.parentElement.closest('details')) fold.open = true;
    }
  };
};
