// The files that the user sends to the agents of one machine. The conversation names them by their path, also after months,
// so Circus never removes them.
import { appendFile, mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import names from '../links/names.js';

const FOLDER = ['.local','state','circus','attachments'];
const ID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/;
/** What a file name of Windows, a tag, Markdown or an address cannot have. */
const UNSAFE = /[\p{Cc}"<>()[\]\\/:*?|%#`]/gu;
const NAME_LENGTH = 120;

/** The end of a long name has its type. */
export function safeName(name) {
  const plain = [...name.replace(UNSAFE,'_').trim()].slice(-NAME_LENGTH).join('').replace(/[. ]+$/,'');
  return /[^._ ]/.test(plain) ? plain : 'file';
}

/**
 * copy(from, to): brings a file of this computer to the other machine. Without it the machine is this computer.
 * home: the home of the user on the machine. root: the home on this computer.
 */
export function createKeeper({copy,home,root = homedir()}) {
  /** Adds a part of a file. The last one answers with its path on the machine, always with forward slashes. */
  return async ({id,name,from,data,isLast}) => {
    if (!ID.test(id)) throw new Error('The file has no valid ID');
    const folder = join(root,...FOLDER,id),file = safeName(name),path = join(folder,file);
    if (!from) {
      await mkdir(folder,{recursive:true,mode:0o700});
      await writeFile(path,'',{mode:0o600});
    }
    if ((await stat(path)).size !== from) throw new Error(`A part of ${name} did not arrive`);
    await appendFile(path,Buffer.from(data,'base64'));
    if (!isLast) return {};
    if (!copy) return {path:names.plain(path)};
    const target = [names.plain(home()),...FOLDER,id,file].join('/');
    try {
      await copy(path,target);
    } finally {
      await rm(folder,{recursive:true});
    }
    return {path:target};
  };
}
