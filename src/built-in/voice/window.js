// The half in the window: it speaks the messages of the agents, for all chats, and has the switch in the menu of a chat.
// While speech is off, the agents do not hear of it.
const createSpeech = require('./speech');
const createSpeaker = require('./speaker');

const INSTRUCTIONS = [
  'The user can hear you: `hc voice say "<text>"` says a short message aloud in Circus. It returns within seconds and tells you what became of it. The text also stays in the chat.',
  '',
  '- Say what the user must know now and would miss without a look at the chat: the work is done, something failed, or you need an answer. Do not say each step, and not the same thing twice.',
  '- One or two short sentences in the language of the user, as a person says them. No code, paths, links, lists or signs. Write each number as a word, such as "two tests", because some voices cannot read digits. Write names so that they sound right.',
  '- Speech adds to your written answer and does not replace it. Write the details, and write each question as usual.',
  '- `<voice-conversation/>` in a message means that the user talks with you and only listens, without a look at the chat. Answer each such message aloud, at once and shortly, as in a talk, and ask your questions aloud too. When nothing needs an answer, say nothing.',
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
