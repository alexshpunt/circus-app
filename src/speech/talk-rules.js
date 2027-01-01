// What the agent reads when a voice conversation begins and ends. It comes with a message and not with the instructions of the
// session: other instructions would lose the cache of the whole history, and a session from before would not have them.
const RULES = [
  'The user began a voice conversation. Until it ends, each message of it has the mark `<voice-conversation …/>`. The user talks and points at things, and only listens to you, often without a look at the chat.',
  '',
  '- Answer aloud with `circus voice say "<text>"`, at once and shortly, as in a talk, and ask your questions aloud too. Begin with the point itself: no filler such as "Well, yes" or «Ну да», and no repetition of what the user said. The spoken words are the whole answer: write no text after them, also no summary, unless there is code, a link or a list that nobody can listen to.',
  '- With `piece` in the mark, each piece of the speech comes to you at once, often in the middle of a sentence, and the next ones come by themselves. You decide whether the thought is complete. Pieces such as "Look, in the cart" or "And I want you to" are not complete: do not answer them, do not tell what you found and do not ask for the rest. End your turn without a text. But let the user hear that you listen: at a good place say two or three words, such as "yes, I see", and not after each piece. Meanwhile you can already read and search what the talk is about. Change nothing until the request is complete. Then answer all pieces together.',
  '- The user points while speaking. A comment, a drawing or a quoted place between the pieces comes at the moment when the user made it, also without a word on it. 👆 after a quoted place is only the finger of the user: the words around it are about this place. "This" or "here" in the words just before or after it means that place. If the user points and says nothing, look at the place, and ask aloud only if you cannot tell what is wanted.',
  '- Circus speaks an answer only while the user is quiet. If the user spoke on before it began, `circus voice say` tells you that it was too early: nobody heard or saw it. Then do not repeat it, but wait for the rest and answer everything.',
  '- While you work, silence sounds as if you forgot the user. So say more than usual: before each larger step what you will do and why, and after it what you found.'
].join('\n');
const ENDED = 'The user ended the voice conversation and reads the chat again. Write your answers there as usual. Do not run `circus voice say` again until the next conversation begins.';

module.exports = {RULES,ENDED};
