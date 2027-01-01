// What a chat works on, as the entries of its history tell it.
export const TYPE = "work";

/**
 * set: the agent told its work, and a part that it left out stays. An empty goal takes the goal away.
 * done: it said that it finished. ended: this took a goal or a task with it. wait: it said what it waits for.
 * talk: a voice conversation with the user began or ended, from the window.
 * rested: it stopped, and Circus knew why. programs: what it had running then. asked: Circus reminded it.
 */
export type Entry =
  | { event: "set"; title?: string; goal?: string }
  | { event: "done"; ended: boolean; verification?: string }
  | { event: "wait"; reason: string }
  | { event: "talk"; isTalking: boolean }
  | { event: "rested"; programs: string[] }
  | { event: "asked" };

export type Work = {
  title?: string;
  goal?: string;
  /** The agent told what this chat is for, and did not finish it since. */
  isTold: boolean;
  isTalking: boolean;
  /** The programs that ran at an earlier stop. One that still runs, such as a server, is nothing to wait for. */
  programs: string[];
  /** Without the conversations. */
  last?: Entry;
};

export function readWork(entries: Entry[]): Work {
  const work: Work = { isTold: false, isTalking: false, programs: [] };
  for (const entry of entries) {
    if (entry.event === "talk") {
      work.isTalking = entry.isTalking;
      continue;
    }
    work.last = entry;
    if (entry.event === "set") {
      work.isTold = true;
      work.title = entry.title ?? work.title;
      work.goal = (entry.goal ?? work.goal) || undefined;
    } else if (entry.event === "done" && entry.ended) {
      work.isTold = false;
      work.goal = undefined;
    } else if (entry.event === "rested") work.programs = entry.programs;
  }
  return work;
}
