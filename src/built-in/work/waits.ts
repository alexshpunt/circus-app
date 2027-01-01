// What Circus sees by itself when an agent stops: whether there is something to remind it of, and what it waits for.
import type { Chat, Core, Task, Terminal } from "./core-types.ts";
import type { Work } from "./record.ts";

// A background question does not stop the work, so nobody waits for it.
const QUESTION = /^ {0,3}(`{3,}|~{3,})question[ \t]*$/m;
/** The states of a helper in which its result still comes. */
const AT_WORK = ["working", "blocked"];

type Reason = { isSilent: true } | { programs: string[] } | { task: Task | null };
type FindOwn = (terminal: string) => Promise<{ task: Task | null; isHelper: boolean }>;

/** isSilent: nothing to remind of. programs: it waits, and these run. task: remind it of this task, or of its goal. */
export async function findReason(core: Core, chat: Chat, work: Work, findOwn: FindOwn): Promise<Reason> {
  const isThis = ({ agent, session }: Chat) => agent === chat.agent && session === chat.session;
  const done: Chat[] = await core.host("GET", "/chats/done");
  if (done.some(isThis)) return { isSilent: true };
  const terminal: string = (await core.host("GET", `/sessions/${encodeURIComponent(chat.session)}/terminal`)).terminal;
  const { task, isHelper } = await findOwn(terminal);
  // The owner of a helper hears each stop of it. A chat with only a name is a talk, which has no end to tell.
  if (isHelper || (work.isTold && !work.goal && !task)) return { isSilent: true };

  const { terminals }: { terminals: Terminal[] } = await core.call("terminal.list", {});
  const folder = terminals.find(({ address }) => address === terminal)?.cwd;
  if (await isClown(core, chat, folder)) return { isSilent: true };
  const own = terminals.filter(({ parent, state }) => parent === terminal && state === "live");
  const programs = own.filter(({ status }) => !status).map(({ address }) => address);
  const waits =
    own.some(({ status }) => status && AT_WORK.includes(status)) ||
    programs.some((address) => !work.programs.includes(address)) ||
    (await hasAsked(core, chat));
  return waits ? { programs } : { task };
}

/** Also a clown that does a routine, and one that has another agent since a moment: its record does not name the session yet. */
async function isClown(core: Core, { session }: Chat, folder?: string): Promise<boolean> {
  const clowns: { folder: string; session?: string | null }[] = await core.host("GET", "/clowns");
  if (clowns.some((clown) => clown.session === session || clown.folder === folder)) return true;
  const routines: { runs: { session?: string | null }[] }[] = await core.host("GET", "/routines");
  return routines.some(({ runs }) => runs.some((run) => run.session === session));
}

/** Whether the last message with words about a question is one of the agent. */
async function hasAsked(core: Core, chat: Chat): Promise<boolean> {
  const [found] = await core.host("POST", "/blocks", { language: "question", sessions: [chat] });
  const last = found?.messages.at(-1);
  return !!last && !last.from_user && QUESTION.test(last.text);
}
