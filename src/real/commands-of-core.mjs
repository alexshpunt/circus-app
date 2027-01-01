// The commands that extensions add to circus. The page uses those that work without a terminal, such as circus voice.
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** post(path, body): asks the agent host. argv: the words after circus. Resolves with the JSON of the answer. */
export async function runCommand(post, argv, folder) {
  const {done,failed} = await post('/commands',{argv,folder,terminal:null,caller:'circus'}).catch(error => {
    // A host without the question gives no reason.
    if (error.status === 404) return {};
    throw error;
  });
  if (failed) throw new Error([failed.message,failed.hint].filter(Boolean).join(' '));
  if (!done) throw new Error('Circus Core is too old for this. It updates with Circus.');
  return done.json;
}

/**
 * data: a WAV recording in Base64. by: {source, model} for another one than the chosen one, or nothing. run(argv): runs a
 * command. The file is there only until the text is.
 */
export async function transcribe(data, by, run) {
  const folder = await mkdtemp(join(tmpdir(),'circus-voice-')),path = join(folder,'message.wav');
  try {
    await writeFile(path,Buffer.from(data,'base64'),{mode:0o600});
    return await run(['voice','transcribe',path,...Object.entries(by ?? {}).flatMap(([name,value]) => ['--' + name,value])]);
  } finally {
    await rm(folder,{recursive:true});
  }
}
