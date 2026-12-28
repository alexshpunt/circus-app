// The skills and prompts of an agent in the plus menu and in a message. Run: node --test checks/agent-commands.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const {groupCommands,writeCommand} = load('real/commands');
const createConversation = load('real/conversation');

const command = (name, source) => ({type:'command',name,description:name + ' it',...(source && {_meta:{'app.circus/source':source}})});
const shown = commands => groupCommands(commands).map(({name,entries}) => [name,...entries.map(({name,invoke}) => name + ' ' + invoke)]);

test('the menu has the skills and prompts of the agent',() => {
  const pi = [command('compact'),command('plan','extension'),command('commit','prompt'),command('skill:fix-bug','skill')];
  assert.deepEqual(shown(pi),[['Skill','fix-bug /skill:fix-bug'],['Prompt','commit /commit']]);
  // A host from before does not tell the sources.
  assert.deepEqual(shown([command('commit'),command('skill:fix-bug')]),[['Skill','fix-bug /skill:fix-bug']]);
  const codex = [command('logout'),command('$design'),command('$app-68de829bf7648191acd70a907364c67c:playlists')];
  assert.deepEqual(shown(codex),[['Skill','design $design','playlists $app-68de829bf7648191acd70a907364c67c:playlists']]);
});

test('an agent that does not sort its commands has them in one list',() => {
  assert.deepEqual(shown([command('init'),command('docs')]),[['Skill or command','init /init','docs /docs']]);
  assert.deepEqual(shown([]),[]);
});

test('the chosen command stands at the start of the message',() => {
  const assets = new Map([['attachment:0a',{kind:'skill',name:'fix-bug',invoke:'/skill:fix-bug'}],['attachment:0b',{name:'Shot'}],['attachment:0c',{kind:'skill',name:'Sample'}]]);
  const chip = '![Attachment](attachment:0a)',shot = '![Attachment](attachment:0b)',sample = '![Attachment](attachment:0c)';
  const write = message => writeCommand(message,assets);
  assert.equal(write(`${chip}\n\nThe menu`),'/skill:fix-bug The menu');
  assert.equal(write(chip),'/skill:fix-bug');
  assert.equal(write(`${shot} ${chip}\n\nThe menu`),`/skill:fix-bug The menu\n\n${shot}`);
  assert.equal(write(`${chip} ${shot}`),`/skill:fix-bug\n\n${shot}`);
  // A quote needs a line of its own.
  assert.equal(write(`${chip}\n\n> Wrong`),'/skill:fix-bug \n\n> Wrong');
  for (const message of ['The menu',`${shot}\n\nThe menu`,`${sample}\n\nThe menu`]) assert.equal(write(message),message);
});

test('a replay shows a skill of Pi as the user wrote it',() => {
  const conversation = createConversation({});
  const tell = value => conversation.take({time:'2026-01-01T10:00:00Z',direction:'from_agent',message:{method:'session/update',
    params:{update:{sessionUpdate:'user_message',messageId:value,content:[{type:'text',text:value}]}}}});
  tell('<skill name="fix-bug" location="/skills/fix-bug/SKILL.md">\nReferences are relative.\n\n# Fix\n</skill>\n\nThe menu\n\nand more');
  tell('<skill name="fix-bug" location="/skills/fix-bug/SKILL.md">\n# Fix\n</skill>');
  assert.deepEqual(conversation.turns.map(({user}) => user),['/skill:fix-bug The menu\n\nand more','/skill:fix-bug']);
});

test('a chat keeps the commands of its session',() => {
  const conversation = createConversation({}),commands = [command('init')];
  conversation.take({time:'2026-01-01T10:00:00Z',direction:'from_agent',message:{method:'session/update',
    params:{update:{sessionUpdate:'available_commands_update',availableCommands:commands}}}});
  assert.deepEqual(conversation.commands,commands);
});
