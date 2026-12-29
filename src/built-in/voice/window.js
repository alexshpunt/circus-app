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
