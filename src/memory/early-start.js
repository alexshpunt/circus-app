// Tells Circus Core that a message comes soon, so that the models of the memory start before it. After a rest they need some
// seconds. It never tells the text.
//
// A look at a chat is no sign, and Circus puts the cursor into the field by itself then. These are signs: a text in the field, a
// press into it, the way back from another program into the field, and Ctrl, Alt or the Windows key without a second key. A
// program for dictation takes its shortcut, such as Ctrl+Space, and the page sees only the first key of it.
const AGAIN_MS = 60_000,ALONE_MS = 300;
const FIRST_KEYS = ['Control','Alt','Meta'];

/**
 * fields: the elements where the user writes. isOn(): the chat gets records. started: when each machine began last, one Map for
 * all chats of the window. machine(): the one of this chat. ask(): sends the request. Returns begin(), for a sign that is not in
 * the fields, such as the microphone.
 */
module.exports = function createEarlyStart({fields,isOn,started,machine,ask}) {
  let isAway = false,alone;
  const isWriting = () => fields.some(field => field.contains(document.activeElement));
  function begin() {
    const place = machine(),now = Date.now();
    if (!isOn() || now - (started.get(place) ?? -Infinity) < AGAIN_MS) return;
    started.set(place,now);
    // An older Circus Core does not know the request. A message gets its records without it too, only later.
    ask().catch(() => started.delete(place));
  }
  const forget = () => clearTimeout(alone);
  for (const field of fields) {
    field.addEventListener('input',begin);
    field.addEventListener('pointerdown',begin);
  }
  document.addEventListener('keydown',({key,repeat}) => {
    if (repeat) return;
    forget();
    if (FIRST_KEYS.includes(key) && isWriting()) alone = setTimeout(begin,ALONE_MS);
  },true);
  document.addEventListener('pointerdown',forget,true);
  window.addEventListener('blur',() => {
    forget();
    // The focus can also go to another page of the same window.
    setTimeout(() => {isAway = !window.top.document.hasFocus()});
  });
  window.addEventListener('focus',() => {
    if (isAway && isWriting()) begin();
    isAway = false;
  });
  return begin;
};
