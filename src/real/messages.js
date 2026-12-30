// Each message that an agent can send: the kinds of `session/update`, the other methods of ACP and our additions.
// checks/agent-message-list.test.mjs compares this list with the pinned schema and with the reader.
//   handler: the module that reads the message.
//   task:    the task that adds the view. Next to a handler, a part of the message has no view yet.
//   reason:  why the user does not need the message.
const READER = {handler:'real/reader'};
const waitsFor = task => ({task});

const updates = {
  user_message:READER,
  user_message_chunk:READER,
  agent_message:READER,
  agent_message_chunk:READER,
  agent_thought:READER,
  agent_thought_chunk:READER,
  tool_call_update:READER,
  tool_call_content_chunk:READER,
  terminal_update:READER,
  terminal_output_chunk:READER,
  state_update:READER,
  replay_complete:READER,
  cursor_update:READER,
  session_rewound:READER,
  compaction_update:READER,
  compaction_summary_chunk:READER,
  usage_update:READER,
  session_info_update:READER,
  config_option_update:READER,
  available_commands_update:READER,
  // Only the time of a retry and of the end of a model call, so far.
  notice:{handler:'real/silence',task:'LPT-3508'},
  plan_update:waitsFor('LPT-3510'),
  plan_removed:waitsFor('LPT-3510'),
  // Also real/subagents. This one keeps the list of what runs in the background.
  subagent_update:READER,
  session_message:{handler:'real/subagents'},
  session_message_chunk:{handler:'real/subagents'},
  // The tab Usage has the numbers of the whole chat from usage_update, see real/spending.
  token_usage:{handler:'real/silence'},
  prompt_suggestions_update:waitsFor('LPT-3514')
};

const methods = {
  'session/update':READER,
  'session/request_permission':READER,
  'elicitation/create':{...READER,task:'LPT-3515'},
  'elicitation/complete':READER,
  // The agent does not wait for the answer to its question any more.
  '$/cancel_request':READER,
  'auth/status_update':waitsFor('LPT-3516'),
  'quota/status_update':waitsFor('LPT-3509'),
  'mcp/message':{reason:'Circus offers no MCP server over ACP, so there is nobody to talk to'},
  '_app.circus/outbox':READER,
  '_app.circus/entries':{handler:'real/chat'},
  '_app.circus/queue':{reason:'The chat knows its own messages that wait, and one from an extension shows when the agent takes it'},
  '_app.circus/status':{handler:'real/extension-lines'},
  '_app.circus/widget':{handler:'real/extension-lines'},
  '_app.circus/draft':waitsFor('LPT-3515')
};

const isRead = method => !!methods[method]?.handler;

const logged = new Set();
/** Leaves one line in the log for each name. An extension can send the same message many times in a second. */
function logUnread(name) {
  if (logged.has(name)) return;
  logged.add(name);
  const {task,reason} = updates[name] ?? methods[name] ?? {};
  console.warn(`Circus does not read the message ${name} of an agent: ${reason ?? (task ? `it waits for ${task}` : 'it is not in the list of real/messages.js')}`);
}

module.exports = {updates,methods,isRead,logUnread};
