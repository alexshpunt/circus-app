// The skills and prompts of an agent for the plus menu. An agent tells them in one list with its other commands, and a
// message calls one by its name at the start.
const SOURCE = 'app.circus/source';
const REFERENCE = /!\[[^\]]*\]\((attachment:[a-f0-9-]+)\)/g;
const LEADING_PICTURES = /^(?:!\[[^\]]*\]\(attachment:[a-f0-9-]+\)\s*)+/;
// Pi gives the message back with the whole text of the skill.
const PI_SKILL = /^<skill name="([^"]+)" location="[^"]*">\n[\s\S]*?\n<\/skill>(?:\n\n([\s\S]+))?$/;
// Text that starts a block of Markdown only at the start of a line.
const BLOCK = /^(?:[>#|`~*+-]|\d+[.)])/;

const SKILLS = {kind:'skill',name:'Skill',search:'Search skills…'};
const PROMPTS = {kind:'prompt',name:'Prompt',search:'Search prompts…'};
// Claude Code and OpenCode do not tell which of their commands are skills.
const ALL = {kind:'command',name:'Skill or command',search:'Search skills and commands…'};

function kindOf({name,_meta}) {
  if (_meta?.[SOURCE]) return _meta[SOURCE];
  return /^(?:skill:|\$)/.test(name) ? 'skill' : undefined;
}
const entryOf = ({name,description}) => ({
  // Codex puts the ID of an app in front of its skills.
  name:name.replace(/^(?:skill:|\$)/,'').replace(/^app-[0-9a-f]{16,}:/,''),
  desc:description ?? '',
  invoke:name.startsWith('$') ? name : '/' + name
});

/** The groups of the menu: [{kind, name, search, entries: [{name, desc, invoke}]}]. A group without entries is left out. */
function groupCommands(commands) {
  const isSorted = commands.some(command => ['skill','prompt'].includes(kindOf(command)));
  const group = (head, own) => ({...head,entries:own.map(entryOf)});
  const groups = isSorted
    ? [SKILLS,PROMPTS].map(head => group(head,commands.filter(command => kindOf(command) === head.kind)))
    : [group(ALL,commands)];
  return groups.filter(({entries}) => entries.length);
}

/** A message with the chosen or typed command in front of its attachments. An agent takes one only at the start, before a space. */
function writeCommand(message, assets) {
  let command;
  const rest = message.replace(REFERENCE,(reference,key) => {
    const invoke = assets.get(key)?.invoke;
    if (!invoke) return reference;
    command ??= invoke;
    return '';
  }).trim();
  const pictures = rest.match(LEADING_PICTURES)?.[0] ?? '',words = rest.slice(pictures.length);
  if (!command) return pictures && words.startsWith('/') ? `${words}\n\n${pictures.trim()}` : message;
  const call = words && command + (BLOCK.test(words) ? ' \n\n' : ' ') + words;
  return [call || command,pictures.trim()].filter(Boolean).join('\n\n');
}

/** The text of a message as the user wrote it. */
function foldSkill(text) {
  const [,name,words] = text.match(PI_SKILL) ?? [];
  return name ? `/skill:${name}${words ? ' ' + words : ''}` : text;
}

module.exports = {groupCommands,writeCommand,foldSkill};
