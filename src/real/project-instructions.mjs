// Brings the instructions of projects to the agent host of another machine. The list of projects and the instructions are on
// this computer. Circus Core decides what the machine needs, so this only carries the answer.
import { Refusal } from './core.mjs';

/**
 * share: asks this computer for what the machine needs, with the projects in which a chat begins. bring: gives it to the
 * host there. An older host at one of the ends does not know them, and then the chats there work without these instructions.
 */
export function createCourier({share, bring}) {
  /** Nothing before the first chat: a machine without one needs no instructions. */
  let brought,way,opening = [],isOutdated = false,hasChats = false;

  async function carry() {
    do {
      isOutdated = false;
      const now = await unlessOlder(() => share(opening.splice(0)));
      if (now === undefined) return;
      const text = JSON.stringify(now);
      if (text !== brought && await unlessOlder(() => bring(now).then(() => true))) brought = text;
    } while (isOutdated);
  }
  /** Two at the same time could arrive in the wrong order. */
  function start() {
    isOutdated = true;
    return way ??= carry().finally(() => way = undefined);
  }
  return {
    /** Ends when the machine has what a chat needs there. project: the one in which the chat begins, if the list does not have it yet. */
    async open(project) {
      hasChats = true;
      if (project) opening.push(project);
      if (project || brought === undefined) await start();
      else await way;
    },
    /**
     * Before each message to an agent there, so that it does not overtake a change that the user just saved. It asks only this
     * computer, if nothing changed. The message goes also when this fails.
     */
    async settle() {
      if (hasChats) await start().catch(() => brought = undefined);
    },
    /** Something changed on this computer. What fails comes with the next change or the next chat. */
    update() {
      if (hasChats) start().catch(() => brought = undefined);
    },
    /** Another host answers on the machine. */
    forget() {
      brought = undefined;
    }
  };
}

async function unlessOlder(ask) {
  try {
    return await ask();
  } catch (error) {
    if (error instanceof Refusal && error.status === 404) return undefined;
    throw error;
  }
}
