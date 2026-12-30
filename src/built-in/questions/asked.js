// The questions of one chat, read from its messages. The window and the command of hc use it.
const {findBlocks,keyOf,parseQuestion,findAnswer} = require('./text');
const NO_ANSWER = 'No answer';
// The data in the history of a chat about the questions that its agent closed: {question: its mark, reason}. isOpen: the user
// took it back. The last one for a question counts.
const DISMISSALS = 'question-dismissal';

/**
 * messages: [{from_user, id, text, time}] in their order. dismissals: the data of DISMISSALS. isCleared(question): the user took
 * it out of the list. sentTo(question): an answer that the messages do not have yet. Returns {open: [[question]], closed:
 * [{question, answer, dismissal}]}. An answer wins over a dismissal.
 * passed: the agent does not wait for the question any more. isDropped: the user wrote something else than answers after it.
 */
function readQuestions(chat, messages, {dismissals = [],isCleared = () => false,sentTo = () => {}} = {}) {
  const lastWord = new Map(dismissals.map(one => [one.question,one]));
  const last = new Map(),open = [],closed = [],after = new Map(),given = new Set();
  messages.forEach(({from_user:isUser,id,text,time},index) => {
    if (isUser) return;
    const replies = messages.slice(index + 1).filter(({from_user}) => from_user);
    const all = findBlocks(text).map((block,number) => {
      const background = block.info === 'background';
      // The user wrote something else, and the agent went on. The question stays, but nothing waits for it.
      return {key:keyOf(chat,block),id:`${time}#${number}`,mark:`${id}#${number}`,chat,at:time,background,passed:!background && replies.length > 0,before:block.before,...parseQuestion(block.source)};
    });
    const plain = [];
    for (const question of all) {
      last.set(question.key,question);
      after.set(question,replies);
      const reply = replies.find(({text}) => findAnswer(question,text,all) !== undefined);
      if (reply) given.add(reply);
      const answer = reply ? findAnswer(question,reply.text,all) : sentTo(question);
      const word = lastWord.get(question.mark),dismissal = answer === undefined && word && !word.isOpen ? word : undefined;
      if (answer !== undefined || dismissal || isCleared(question)) closed.push({question,answer:answer ?? NO_ANSWER,dismissal});
      else if (question.background) open.push([question]);
      else {
        if (!plain.length) open.push(plain);
        plain.push(question);
      }
    }
  });
  for (const question of open.flat()) question.isDropped = !question.background && after.get(question).some(reply => !given.has(reply));
  // An agent can ask the same again. Only the last one counts.
  const isLast = question => last.get(question.key) === question;
  return {open:open.map(questions => questions.filter(isLast)).filter(({length}) => length),closed:closed.filter(({question}) => isLast(question))};
}
/** What stands in the place of the answer. */
const closedWords = ({answer,dismissal}) => dismissal ? ['Closed by the agent',dismissal.reason].filter(Boolean).join(': ') : answer;
module.exports = {NO_ANSWER,DISMISSALS,readQuestions,closedWords};
