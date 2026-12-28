// The name of a chat. The agent gives one, and a name from the user hides it until the user resets it.
// chat: the saved data of the chat. title is the name that shows, named says that the user chose it, and
// defaultTitle is what shows without the choice: the title from the agent, or the first message until it has one.

/** The user chose a name. */
exports.rename = (chat, title) => {
  if (!chat.named) chat.defaultTitle = chat.title;
  Object.assign(chat,{title,named:true});
};
/** The agent gave its session a title. */
exports.hear = (chat, title) => {
  chat.defaultTitle = title;
  if (!chat.named) chat.title = title;
};
/** Takes the choice of the user back. title: the default name. */
exports.reset = (chat, title) => {
  Object.assign(chat,{title,named:false});
};
