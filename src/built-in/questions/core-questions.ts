// `circus questions`: an agent lists what it asked in its chat, and closes what nobody has to answer any more. A closed question is
// an entry in the history of the chat, so all windows close it, also one that opens later. See asked.js for the entry.
import asked from "./asked.js";
import texts from "./text.js";
import { refusal } from "./core-types.ts";
import type { Chat, Context, Core } from "./core-types.ts";

type Question = { mark: string; prompt: string; options: { label: string }[]; at?: string; background: boolean; passed: boolean; urgent?: string };
type Dismissal = { question: string; reason?: string; isOpen?: boolean };
type Closed = { question: Question; answer: string; dismissal: Dismissal | undefined };
type State = "waits" | "background" | "passed" | "answered" | "dismissed";
type Item = { id: string; question: string; state: State; asked?: string; urgent?: string; options?: string[]; answer?: string; reason?: string };

const MEANING: Partial<Record<State, string>> = {
  background: "in the background",
  passed: "the user wrote something else",
};
/** By time, and those of one message in their order there. */
const byPlace = (one: Item, other: Item) =>
  String(one.asked).localeCompare(String(other.asked)) || one.id.localeCompare(other.id, "en", { numeric: true });
const inLine = (text: string) => texts.plain(text).replace(/\s+/g, " ");

/** The questions of a chat as the window has them: {open: [[question]], closed: [{question, answer, dismissal}]}. */
export async function readAsked(core: Core, { agent, session }: Chat): Promise<{ open: Question[][]; closed: Closed[] }> {
  const query = new URLSearchParams({ agent, session, type: asked.DISMISSALS });
  const [[found], entries] = await Promise.all([
    core.host("POST", "/blocks", { language: texts.LANGUAGE, sessions: [{ agent, session }] }),
    core.host("GET", `/entries?${query}`),
  ]);
  return asked.readQuestions(session, found?.messages ?? [], { dismissals: entries.map(({ data }: { data: Dismissal }) => data) });
}

const toItem = ({ mark, prompt, options, at, urgent }: Question, state: State): Item => ({
  id: mark,
  question: texts.plain(prompt),
  state,
  asked: at,
  urgent,
  ...(options.length && { options: options.map(({ label }) => texts.plain(label)) }),
});
const openItem = (question: Question) => toItem(question, question.background ? "background" : question.passed ? "passed" : "waits");
const closedItem = ({ question, answer, dismissal }: Closed): Item =>
  dismissal ? { ...toItem(question, "dismissed"), reason: dismissal.reason } : { ...toItem(question, "answered"), answer };

function lineOf({ id, question, state, answer, reason }: Item) {
  const end = state === "answered" ? `answered: ${inLine(answer ?? "") || "with a picture"}` : state === "dismissed" ? ["dismissed", reason].filter(Boolean).join(": ") : MEANING[state];
  return `${id}  ${inLine(question)}${end ? ` (${end})` : ""}`;
}

export default function addQuestions(core: Core) {
  async function chatOf(context: Context) {
    const chat = await core.ownChat(context);
    if (!chat) throw refusal("not_found", "only the agent of a chat in Circus has questions", "run it as that agent");
    return chat;
  }

  core.addCommand("questions ls", {
    description: "List the questions of your chat that the user did not answer yet, with their IDs, the oldest first",
    options: { all: { description: "Also those that are answered or dismissed" } },
    async run({ all }: { all?: boolean }, context) {
      const { open, closed } = await readAsked(core, await chatOf(context));
      const items = [...open.flat().map(openItem), ...(all ? closed.map(closedItem) : [])];
      items.sort(byPlace);
      const none = all ? "You asked nothing in this chat." : "No question is open.";
      return { text: items.map(lineOf).join("\n") || none, json: { questions: items } };
    },
  });

  core.addCommand("questions dismiss <id...>", {
    description: "Close open questions of your chat that need no answer any more. They leave the Inbox of the user",
    options: { reason: { value: "TEXT", description: "Why, in a few words. The user sees it at the question" } },
    async run({ id: ids, reason }: { id: string[]; reason?: string }, context) {
      const chat = await chatOf(context);
      const { open, closed } = await readAsked(core, chat);
      const questions = new Map(open.flat().map((question) => [question.mark, question]));
      const ended = new Map(closed.map((one) => [one.question.mark, one]));
      const wanted = [...new Set(ids)];
      // One wrong ID closes nothing, so the agent can repeat the whole call.
      for (const id of wanted) {
        const over = ended.get(id);
        if (over && !over.dismissal) throw refusal("invalid_params", `the user answered ${id} already: ${inLine(over.answer)}`, "leave it out. Nothing was dismissed");
        if (!over && !questions.has(id)) throw refusal("not_found", `your chat has no open question ${id}`, "see circus questions ls. Nothing was dismissed");
      }
      const dismissed = wanted.flatMap((id) => questions.get(id) ?? []);
      for (const { mark } of dismissed) {
        const data: Dismissal = { question: mark, ...(reason && { reason }) };
        await core.host("POST", "/entries", { ...chat, type: asked.DISMISSALS, data });
      }
      const left = questions.size - dismissed.length;
      const text = [...dismissed.map(({ prompt }) => `Dismissed: ${inLine(prompt)}`), left ? `Still open: ${left}` : "No question is open any more."].join("\n");
      return { text, json: { dismissed: dismissed.map(({ mark, prompt }) => ({ id: mark, question: texts.plain(prompt) })), open: left } };
    },
  });
}
