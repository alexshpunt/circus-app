// The emoji under the messages. Those of the user stand under an answer, and those of the agent under a message of the
// user. Each one is an entry in the history of the chat, and the last entry for a message counts, see core-reactions.ts.
const centeredSign = require('./centered-sign');
const TYPE = 'emoji-reaction',NOTICE_MS = 3000,QUOTE = 200;

/** The text without the signs of Markdown that would only disturb a short quote. */
const wordsOf = text => text.replace(/^\s*```.*$/gm,' ').replace(/<[^>]*>/g,' ').replace(/^\s*(?:#+|>)\s+/gm,'').replace(/[*`]+/g,'').replace(/\s+/g,' ').trim();
const quoteOf = text => {
  // Code says little in a quote, but the user often reacts to a question. An answer can also be only code.
  const spoken = text.replace(/```(\S*)([^]*?)(?:```|$)/g,(_,language,inside) => language === 'question' ? inside : ' ');
  const words = wordsOf(spoken) || wordsOf(text);
  return words.length > QUOTE ? words.slice(0,QUOTE).trimEnd() + '…' : words;
};

/** Shows the reactions and the button for one. picker(anchor, choose): opens the emoji. */
module.exports = function addReactions(circus, picker) {
  const {chat,kit,agents} = circus;
  // What the user pressed and the history does not have yet, and the notices that wait: {message: emoji}, {message: timer}.
  const pressed = new Map(),waiting = new Map();

  function emojiOf(from, ids) {
    const last = new Map();
    for (const {message,from:who,emoji} of chat.entries(TYPE)) if (who === from) last.set(message,emoji);
    if (from === 'user') for (const [message,emoji] of pressed) last.set(message,emoji);
    const message = ids.findLast(id => last.get(id));
    return message && {message,emoji:last.get(message)};
  }
  /** The emoji with the mark of who put it: the agent of this chat or the user. */
  function plate(emoji, byAgent, label) {
    const tag = byAgent ? 'span' : 'button';
    const who = byAgent ? agents.icon(chat.agent) : kit.icon('person');
    return `<${tag} ${byAgent ? 'role="img"' : 'type="button" aria-pressed="true"'} class="reaction" title="${label}" aria-label="${label}">`
      + `${centeredSign(kit.esc(emoji))}<span class="reaction-who" aria-hidden="true">${who}</span></${tag}>`;
  }
  const footer = circus.addMessageFooter((box, {ids,isUser,text}) => {
    const own = emojiOf(isUser ? 'agent' : 'user',ids),label = own && (isUser ? `The agent reacted with ${own.emoji}` : `You reacted with ${own.emoji}. Press to take it back`);
    const state = [own?.emoji,label].join();
    // The text of an answer grows, and the button in it can have the focus.
    box.message = {ids,text};
    if (box.dataset.state === state) return;
    const hadFocus = box.contains(document.activeElement);
    box.dataset.state = state;
    box.innerHTML = own ? plate(own.emoji,isUser,kit.esc(label))
      : isUser ? '' : `<button type="button" class="iconbtn" title="React" aria-haspopup="dialog">${kit.textIcon('emoji')}</button>`;
    const button = box.querySelector('button');
    if (hadFocus) button?.focus();
    if (own) return button && (button.onclick = () => put(own.message,'',box.message.text));
    if (button) button.onclick = () => picker(button,emoji => put(box.message.ids.at(-1),emoji,box.message.text));
  });

  function put(message, emoji, text) {
    pressed.set(message,emoji);
    footer.update();
    clearTimeout(waiting.get(message));
    waiting.delete(message);
    // The user can take it back meanwhile, and then the agent hears nothing.
    if (emoji) waiting.set(message,setTimeout(() => {
      waiting.delete(message);
      const notice = `The user reacted with ${emoji} to your message: “${quoteOf(text)}”`;
      chat.tell('Reaction',notice).catch(error => kit.toast(`The agent did not hear of ${emoji}: ${error.message}`));
    },NOTICE_MS));
    chat.addEntry(TYPE,{message,from:'user',emoji}).catch(error => {
      if (pressed.get(message) !== emoji) return;
      clearTimeout(waiting.get(message));
      waiting.delete(message);
      pressed.delete(message);
      kit.toast(`The reaction is not saved: ${error.message}`);
      footer.update();
    });
  }
  circus.on('entries',() => {
    const saved = new Map();
    // The entry of an earlier press can come after a later press.
    for (const {message,from,emoji} of chat.entries(TYPE)) if (from === 'user') saved.set(message,emoji);
    for (const [message,emoji] of pressed) if (saved.get(message) === emoji) pressed.delete(message);
    footer.update();
  });
};
