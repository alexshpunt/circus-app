// The names of all messages that an agent can send to an interface, from the schema of ACP that Circus Core has pinned.
// The names are in acp-names.json, so the unit tests need no network.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { VERSION } from '../../src/real/core.mjs';
import tools from './real-tools.cjs';

export const NAMES = new URL('acp-names.json',import.meta.url);
const CORE = 'https://raw.githubusercontent.com/alexshpunt/circus-core';
const PIN = 'crates/agent-host/protocol/acp-v2/release.json';

export const readNames = async () => JSON.parse(await readFile(NAMES,'utf8'));

/** schema: the unstable one of a release, which also has the stable names. */
export function namesOf(schema) {
  const kinds = schema.$defs.SessionUpdate.anyOf.map(({properties}) => properties.sessionUpdate.const);
  const {client,protocol} = schema['x-methods'];
  // The variant without a name stands for all later ones.
  return {updates:kinds.filter(Boolean),methods:Object.keys({...client,...protocol})};
}

/** Loads the names of the release that Circus Core has in the version that the app asks for. */
export async function loadNames() {
  const tag = 'fork-' + VERSION.split('-fork.')[1].replace('.','-');
  const load = async (folder, name, address) => {
    const file = join(folder,name);
    await tools.download('curl',['-fsSL','-o',file,address]);
    return readFile(file,'utf8');
  };
  const folder = await tools.kept('acp-' + tag,async folder => {
    const {assets} = JSON.parse(await load(folder,'release.json',`${CORE}/${tag}/${PIN}`));
    const {url,sha256} = assets.find(({name}) => name === 'schema.unstable.json');
    const schema = await load(folder,'schema.json',url);
    assert.equal(createHash('sha256').update(schema).digest('hex'),sha256,'The schema is not the one that Circus Core pinned');
  });
  const read = async name => JSON.parse(await readFile(join(folder,name),'utf8'));
  return {release:(await read('release.json')).tag,...namesOf(await read('schema.json'))};
}
