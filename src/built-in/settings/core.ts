// `circus settings`: an agent reads and changes the settings of Circus for its user. An open window does the work and answers through
// the history of the chat, see window.js.
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

type Chat = { agent: string; session: string };
type Setting = { name: string; title: string; about: string; values: string[]; value: string };
type Answer = {
  id: string;
  settings?: Setting[];
  changed?: { name: string; title: string; from: string; to: string };
  error?: string;
  hint?: string;
};
type Request = { action: "list" | "set"; name?: string; value?: string };
type Core = {
  addCommand(usage: string, command: { description: string; run(args: any, context: unknown): Promise<{ text: string; json: unknown }> }): void;
  host(method: string, path: string, body?: unknown): Promise<any>;
  ownChat(context: unknown): Promise<Chat | null>;
};

const WAIT_MS = 6000;
const LOOK_MS = 200;
const ONLY_USER =
  "Only the user can change the private projects, what agents and clowns can read, the options of the agents, and all keys, passwords and logins. `circus guide settings` tells where they are.";

const refusal = (kind: string, message: string, hint?: string) => Object.assign(new Error(message), { kind, hint });

export default function addSettings(core: Core) {
  async function ask(request: Request, context: unknown): Promise<Answer> {
    const chat = await core.ownChat(context);
    if (!chat) throw refusal("not_found", "only the agent of a chat in Circus can use the settings", "run it as that agent");
    const id = randomUUID();
    await core.host("POST", "/entries", { ...chat, type: "settings-request", data: { id, ...request } });
    const path = `/entries?${new URLSearchParams({ ...chat, type: "settings-answer" })}`;
    for (const end = Date.now() + WAIT_MS; Date.now() < end; ) {
      await sleep(LOOK_MS);
      const entries: { data: Answer }[] = await core.host("GET", path);
      const answer = entries.findLast(({ data }) => data.id === id)?.data;
      if (answer?.error) throw refusal("usage", answer.error, answer.hint);
      if (answer) return answer;
    }
    throw refusal("not_ready", "no window of Circus answered", "the settings are in the window: ask the user to open it, then look with `circus settings` before you try again");
  }

  core.addCommand("settings [name]", {
    description: "List the settings of Circus that you can change for the user, with their values",
    async run({ name }: { name?: string }, context) {
      const { settings = [] } = await ask({ action: "list", name }, context);
      const rows = settings.map(({ name, about, values, value }) => `${name} = ${value}\n  ${about} Values: ${values.join(", ")}`);
      return { text: [...rows, ONLY_USER].join("\n"), json: { settings, note: ONLY_USER } };
    },
  });
  core.addCommand("settings set <name> <value>", {
    description: "Change a setting of Circus, only when the user asks for it. It applies at once, and the user can undo it in the chat",
    async run({ name, value }: { name: string; value: string }, context) {
      const { changed } = await ask({ action: "set", name, value }, context);
      const { title, from, to } = changed!;
      const text = from === to ? `${title} is "${to}" already.` : `${title}: "${from}" is now "${to}". The chat shows it with Undo.`;
      return { text, json: { ...changed, text } };
    },
  });
}
