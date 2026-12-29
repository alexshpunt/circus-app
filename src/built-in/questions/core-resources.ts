// Reads the things of a chat for `hc resources`. The rules are those of the tab Resources, because both halves use the same
// modules. The history comes from the agent host, so no window has to be open.
import asked from "./asked.js";
import circus from "./circus.cjs";
import createFound from "./found.js";
import { refusal } from "./core-types.ts";
import type { Chat, Context, Core } from "./core-types.ts";

/** What an extension or the core wrote in the place of the agent, see the reader of the window. */
const NOT_OF_AGENT = "app.circus/fromExtension";

type Answer = { id: string; text: string };
export type Thing = { kind: string; path?: string; [fact: string]: unknown };

export default function createResources(core: Core) {
  async function find(address: string | undefined, context: Context) {
    const terminal = address ?? (await core.ownAgent(context));
    if (!terminal) throw refusal("not_found", "you have no chat in Circus", "name one: --chat <address>, see hc ls");
    try {
      const { agent, session } = await core.host("GET", `/terminals/${encodeURIComponent(terminal)}/chat`);
      const { cwd } = await core.call("terminal.get", { terminal });
      return { chat: { agent, session } as Chat, folder: cwd as string };
    } catch (error: any) {
      if (error.status !== 404 && error.kind !== "not_found") throw error;
      throw refusal("not_found", `${terminal} has no chat in Circus`, "see hc ls for the addresses of the agents");
    }
  }

  async function readAnswers({ agent, session }: Chat) {
    const answers: Answer[] = [];
    let before: string | undefined;
    do {
      const page = await core.host("POST", `/agents/${encodeURIComponent(agent)}/history`, { session, before });
      const part = page.updates.filter((update: any) => update.sessionUpdate === "agent_message" && !update._meta?.[NOT_OF_AGENT]);
      answers.unshift(...part.map(({ messageId, content }: any) => ({ id: messageId, text: [content ?? []].flat().map(({ text = "" }) => text).join("") })));
      before = page.before;
    } while (before);
    return answers;
  }

  async function readQuestions(chat: Chat): Promise<Thing[]> {
    const [found] = await core.host("POST", "/blocks", { language: "question", sessions: [chat] });
    const { open, closed } = asked.readQuestions(chat.session, found?.messages ?? []);
    return [
      ...open.flat().map((question: any) => ({ kind: "question", question, state: "open" })),
      ...closed.toReversed().map(({ question, answer }: any) => ({ kind: "question", question, answer, state: "closed" })),
    ];
  }

  /** Reads the whole chat. address: the terminal of its agent, by default the one of the caller. */
  return async function read(address: string | undefined, context: Context) {
    const { chat, folder } = await find(address, context);
    const [questions, answers] = await Promise.all([readQuestions(chat), readAnswers(chat)]);
    const things: Thing[] = createFound({ kit: { named: circus.named }, chat: { folder } })(answers);
    return { folder, things: [...questions, ...things] };
  };
}
