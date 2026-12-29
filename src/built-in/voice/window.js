// The half in the window: it speaks the messages of the agents, for all chats, and has the switch in the menu of a chat.
// While speech is off, the agents do not hear of it.
const createSpeech = require('./speech');
const createSpeaker = require('./speaker');

const INSTRUCTIONS = [
  'The user can hear you: `hc voice say "<text>"` says a short message aloud in Circus. It returns within seconds and tells you what became of it. The text also stays in the chat.',
  '',
  '- Say what the user must know now and would miss without a look at the chat: the work is done, something failed, or you need an answer. Do not say each step, and not the same thing twice.',
  '- The voice begins while you still write the command, sentence by sentence. So make the first sentence short, put the text into the command itself, and put `hc voice say` before long work and not into a command with it. After `npm test && ` it can speak only when the tests are over.',
  '- One or two short sentences in the language of the user, as a person says them. No code, paths, links, lists or signs. Write each number as a word, such as "two tests", because some voices cannot read digits. Write names so that they sound right.',
  '- What you say is in the chat already, so do not write it again. If it is the whole answer, end your turn without a text. Write only what does not fit into speech, such as details, code and links, and write each question as usual.',
  '- `<voice-conversation/>` in a message means that the user talks with you and only listens, without a look at the chat. Answer aloud, at once and shortly, as in a talk, and ask your questions aloud too. Begin with the point itself: no filler such as "Well, yes" or «Ну да», and no repetition of what the user said. The spoken words are the whole answer: write no text after them, also no summary, unless there is code, a link or a list that nobody can listen to.',
  '- With `piece` in this mark, each piece of the speech comes to you at once, often in the middle of a sentence, and the next ones come by themselves. You decide whether the thought is complete. Pieces such as "Look, in the cart" or "And I want you to" are not complete: do not answer them, do not tell what you found and do not ask for the rest. End your turn without a text. But let the user hear that you listen: at a good place say two or three words, such as "yes, I see", and not after each piece. Meanwhile you can already read and search what the talk is about. Change nothing until the request is complete. Then answer all pieces together. Circus speaks an answer only while the user is quiet. If the user spoke on before it began, `hc voice say` tells you that it was too early: nobody heard or saw it. Then do not repeat it, but wait for the rest and answer everything.',
  '- While you work in such a conversation, silence sounds as if you forgot the user. So say more than usual: before each larger step what you will do and why, and after it what you found. Do this until a message comes without the mark.',
  '- When it was not spoken, go on without a retry. The user chose it, or reads why in the chat.',
  '- A helper of another agent does not speak.'
];

module.exports = function startSpeech({command,chats,storage,instruct,toChats}) {
  const speech = createSpeech({command:command ?? require('./samples'),changed({isOn}) {
    instruct(isOn ? INSTRUCTIONS : undefined);
    speaker.check();
  }});
  const speaker = createSpeaker({chats,storage,speech,locks:navigator.locks,createPlayer:src => new Audio(src)});
  chats.addMenuRow(chat => {
    if (!speech.state()?.isOn) return;
    const isMuted = speaker.isMuted(chat);
    return {name:isMuted ? 'Turn On Speech' : 'Turn Off Speech',icon:'Megaphone',run:() => speaker.mute(chat,!isMuted)};
  });
  toChats({speech,speaker});
  // An agent or another window can change the settings.
  window.addEventListener('focus',speech.read);
  speech.read();
};
