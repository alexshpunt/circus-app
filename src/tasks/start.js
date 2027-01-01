// Start work: a new chat for a task that nobody works on. The chat takes the task before its first message, so two chats
// never work on one task, and the task stays free when the agent does not start.

/** The name of the chat and its first message. */
const wordsOf = ({number,title,linear}) => ({name:number + ': ' + title,text:`Work on the task ${number}: ${title}${linear?.url ? ` (${linear.url})` : ''}

Read it first: \`circus work --task ${number}\` gives it to this chat and shows all of it. If its State or its steps tell of earlier work, go on from there.`});

/**
 * client(): see tasks/client.js. machine(): the machine with the tasks. locks: see machine-locks.js. toast(text).
 * openChat(task, {number, name, text}): makes the chat and sends the text. It resolves when the agent works or did not start.
 */
module.exports = function createTaskStart({client,machine,locks,openChat,toast}) {
  return ({number}) => locks.request(`circus-start-task ${machine()} ${number}`,{ifAvailable:true},async lock => {
    // Another window holds it, or a second press came.
    if (!lock) return toast(`${number} starts already`);
    const known = client();
    await known.read();
    const task = known.get(number);
    if (!task || !known.isOpen(task)) return toast(`${number} is not open any more`);
    if (task.chat) return toast(`${task.chat.name} works on ${number} already`);
    await openChat(task,{number,...wordsOf(task)});
  });
};
