// The stored names of the messages of ACP are those of the Circus Core that the app asks for. A core with another release
// of the schema fails here. Then run: node checks/acp-names.cjs --write
// After that, checks/agent-message-list.test.mjs names each message that src/real/messages.js does not have.
const assert = require('node:assert/strict');
const {writeFile} = require('node:fs/promises');

(async () => {
  const {loadNames,readNames,NAMES} = await import('./lib/acp-names.mjs');
  const names = await loadNames();
  if (process.argv.includes('--write')) await writeFile(NAMES,JSON.stringify(names,null,2) + '\n');
  assert.deepEqual(await readNames(),names,'Circus Core has another release of ACP. Run: node checks/acp-names.cjs --write');
  console.log(`${names.release}: ${names.updates.length} updates and ${names.methods.length} methods`);
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
