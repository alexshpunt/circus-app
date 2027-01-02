// The half in the window: it speaks the messages of the agents, for all chats. While speech is off, the agents do not
// hear of it.
const createSpeech = require('./speech');
const createSpeaker = require('./speaker');

// The same text during a conversation and outside of one: other instructions would lose the cache of the whole history.
const INSTRUCTIONS = [
  '`circus voice say "<text>"` says a short message aloud. It works only in a voice conversation, which the user begins and ends. Each message of a conversation has the mark `<voice-conversation …/>`. Outside of a conversation, never run it: nobody hears it and the text does not reach the chat. Write your answer as usual.',
  '',
  'In a conversation:',
  '- The voice begins while you still write the command, sentence by sentence. So make the first sentence short, put the text into the command itself, and put `circus voice say` before long work and not into a command with it. After `npm test && ` it can speak only when the tests are over.',
  '- One or two short sentences in the language of the user, as a person says them. No code, paths, links, lists or signs. Write each number as a word, such as "two tests", because some voices cannot read digits. Write names so that they sound right.',
  '- What you say is in the chat already, so do not write it again. If it is the whole answer, end your turn without a text. Write only what does not fit into speech, such as details, code and links, and write each question as usual.',
  '- When it was not spoken, go on without a retry.',
  '- A helper of another agent does not speak.'
];

module.exports = function startSpeech({command,chats,storage,locks,instruct,toChats}) {
  const speech = createSpeech({command:command ?? require('./samples'),changed({isOn}) {
    instruct(isOn ? INSTRUCTIONS : undefined);
    speaker.check();
  }});
  const speaker = createSpeaker({chats,storage,speech,locks,createPlayer:src => new Audio(src)});
  toChats({speech,speaker});
  // An agent or another window can change the settings.
  window.addEventListener('focus',speech.read);
  speech.read();
  speaker.findKept().catch(error => console.warn('The kept sounds are not known:',error));
};
