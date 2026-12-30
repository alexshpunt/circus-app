// The text that an extension of the agent wrote for the message field. It goes into an empty field. If the user wrote
// something, it waits until they take or dismiss it. Each text comes once, also when a page opens again and reads what it missed.
const DRAFT = '_app.circus/draft';
const FROM_CORE = 'app.circus/fromCore';

const isPrompt = ({direction,message}) => direction === 'to_agent' && message?.method === 'session/prompt' && !message.params._meta?.[FROM_CORE];
const isText = ({direction,message}) => direction === 'from_agent' && message?.method === DRAFT;

/**
 * saved: what save() returned in the page before this one. Without a time, nobody knows which texts of the past the user saw.
 * place(text): puts the text into the field. Returns false if the user wrote something there.
 * changed(): another text waits, or none.
 */
module.exports = function createOfferedText({saved = {},place,changed}) {
  // The time of the last text, and the text that waits.
  let {time,text = ''} = saved;

  function take(line) {
    const given = line.message.params.text ?? '';
    time = line.time;
    // An empty text takes back the one before.
    text = given.trim() && !place(given) ? given : '';
    changed();
  }

  return {
    isText,take,
    /** lines: what the journal has of the session. Only a text that no page saw comes, and only if the user wrote no message after it. */
    takePast(lines) {
      const last = lines.findLast(isText),isNews = last && time !== undefined && !(Date.parse(last.time) <= Date.parse(time));
      if (isNews && lines.findLastIndex(isPrompt) < lines.indexOf(last)) take(last);
      time = last?.time ?? time ?? '';
    },
    /** The chat goes on with another session. */
    forget() {
      time = undefined;
      text = '';
      changed();
    },
    waiting:() => text,
    /** The user took the text or dismissed it. */
    drop() {
      text = '';
      changed();
    },
    save:() => ({time,text})
  };
};
