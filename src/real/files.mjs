// The files of one machine for its chats. The agent host there looks at the disk.
import { createChanges } from './changes.mjs';
import { Refusal } from './core.mjs';
import { plain, withHome } from './names.mjs';

/** The page puts a large file together from parts, so the messages of the chats do not wait for all of it. */
const PART_BYTES = 1024 * 1024;

/**
 * ask, read: a question to the host, and a part of a file from it. home: the home of the user there.
 * programs: those of the user. They open only files of this computer. machine: its name when it is another one.
 * keep: takes a file of the user, see kept-files.mjs. run(folder, argv): runs a program there, see core.mjs.
 */
export function createFiles({ask,read,home,programs,machine,keep,run}) {
  /** Resolves with null when nothing is there. */
  async function orNothing(work) {
    try {
      return await work;
    } catch (error) {
      if (!(error instanceof Refusal) || error.status !== 404) throw error;
      // The host names the missing file. An older one does not know the question and says nothing.
      if (!error.message) throw new Error(machine ? `The Circus Core there is too old to show files. Run: circus machine update ${machine}` :
        'The running Circus Core of this computer is too old to show files');
      return null;
    }
  }
  const address = (route,path,within) => `${route}?${new URLSearchParams({path,within})}`;
  async function look({path,folder}) {
    const found = await orNothing(ask(address('/files',path,folder)));
    return found && {...found,path:plain(found.path)};
  }

  /** `name` is a path as the agent wrote it, also with a line. */
  async function find({name,folder}) {
    const [,bare,line] = /^(.*?)(?::(\d+)(?:[:-]\d+)*)?$/s.exec(name);
    for (const [path,at] of line ? [[name],[bare,Number(line)]] : [[name]]) {
      const found = await look({path,folder});
      if (found) return {
        path:found.path,folder:found.kind === 'folder',size:found.size,modified:found.modified,line:at,project:withHome(folder,home()),
        ...programs?.facts(found.path)
      };
    }
    return null;
  }
  /** `size` is that of the whole file now. */
  async function readPart({path,folder,from}) {
    const part = await orNothing(read(address('/files/content',path,folder),from,PART_BYTES));
    return part && {data:part.bytes.toString('base64'),size:part.size};
  }
  const actions = {
    find,look,keep,read:readPart,
    /** What the folder has that is not in the last commit. */
    changes:createChanges({run,look,read:readPart,home}),
    /** The Git branch that is checked out in the folder, or null. */
    async branch({folder}) {
      try {
        return (await ask(address('/branch',folder,''))).branch;
      } catch (error) {
        // A host from before the branches does not know the question.
        if (error instanceof Refusal && error.status === 404) return null;
        throw error;
      }
    },
    /** All files of the folder, for a search. */
    names:({folder}) => orNothing(ask(address('/files/names','',folder)))
  };
  return async ({action,...request}) => {
    if (Object.hasOwn(actions,action)) return actions[action](request);
    if (!programs) throw new Error('This file is on another machine');
    await programs[action](request);
  };
}
