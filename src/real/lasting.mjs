// Finds the lines that still count when the lines around them are gone. The agent tells the conversation again when a
// chat asks for it, but not who waits for an answer or what the session uses. The agent host keeps the same lines of a
// file that it removes.

// All other updates belong to the conversation, or the agent tells them after each replay.
const SESSION_UPDATES = new Set(['available_commands_update','config_option_update','session_info_update','usage_update']);
const SESSION_NOTES = new Set(['_app.circus/outbox','_app.circus/queue','_app.circus/status','_app.circus/widget']);

export const isEnd = ({text}) => /^(Exited|Lost the connection)/.test(text);

const names = object => Object.keys(object ?? {}).sort().join();
// Only the last line with a topic counts.
function topicOf({message}) {
  const {method,params} = message,update = params?.update;
  // One update has the title and another one the folder.
  if (SESSION_UPDATES.has(update?.sessionUpdate)) return [update.sessionUpdate,names(update),names(update._meta)].join('/');
  if (SESSION_NOTES.has(method)) return method + '/' + params.key;
}

/** lines: the first ones of a session. isOpen: whether the request of a line has no answer yet. */
export function findLasting(lines, isOpen) {
  const last = new Map();
  let end;
  for (const line of lines) {
    if (isEnd(line)) {
      // The process of the session is gone, and with it everything that it told.
      last.clear();
      end = line;
      continue;
    }
    const topic = topicOf(line);
    if (topic) {
      // The next line with the topic also takes a later place.
      last.delete(topic);
      last.set(topic,line);
    } else if (line.message.method && line.message.id !== undefined) {
      // Without the first lines of its replay, a chat would take the rest for the whole conversation.
      if (isOpen(line) && !line.message.params?.replayFrom) last.set(line,line);
    } else if (line.message.method && line.direction === 'from_agent') {
      // An answer does not count here: the one to a close comes after the end.
      end = undefined;
    }
  }
  return end ? [end,...last.values()] : [...last.values()];
}
