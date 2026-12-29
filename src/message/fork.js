// The button below an answer that opens a new chat with the conversation up to this answer.

/**
 * icon: the drawing of the button.
 * find(turn, answer, isEnd): the place behind the answer, or {problem}: why no chat can go on there. answer: the ID of its
 * last text. isEnd: the turn ends with it.
 * open(place): opens the chat.
 */
module.exports = function createFork({icon,esc,find,open}) {
  return {
    markup(turn, answer, isEnd) {
      if (!answer) return '';
      const {problem} = find(turn,answer,isEnd);
      return `<button class="iconbtn" data-fork="${esc(answer)}"${isEnd ? ' data-end' : ''} title="${esc(problem ?? 'Fork from this answer')}"${problem ? ' disabled' : ''}>${icon}</button>`;
    },
    press({dataset}, turn) {
      const place = find(turn,dataset.fork,'end' in dataset);
      if (!place.problem) open(place);
    }
  };
};
