// `circus emoji`: an agent looks at the last messages of the user and puts an emoji on one. The reactions are entries in the
// history of the chat, and the last entry for a message counts. The window reads and writes the same ones, see reactions.js.
import { refusal } from "./core-types.ts";
import type { Chat, Context, Core } from "./core-types.ts";

const TYPE = "emoji-reaction";
const LISTED = 10;
/** Long work can fill several parts of the history. */
const MOST_PARTS = 20;
const START = 200;

type Message = { id: string; time?: string; text: string };
type Reaction = { message: string; from: "user" | "agent"; emoji: string };

/** Returns the emoji in the form that all systems draw in color. */
function readEmoji(text: string) {
  const emoji = [text, `${text}\uFE0F`].find((form) => /^\p{RGI_Emoji}$/v.test(form));
  if (!emoji) throw refusal("invalid_params", `"${text}" is not one emoji`, "write one, such as circus emoji react 👍");
  return emoji;
}

/** What the user wrote, and not another agent, Circus or an extension. */
function readMessage({ sessionUpdate, messageId, content, _meta: meta = {} }: any): Message | undefined {
  if (sessionUpdate !== "user_message" || meta["app.circus/fromExtension"]) return undefined;
  const text = [content ?? []].flat().map((part: any) => part.text ?? `[${part.type}]`).join(" ");
  if (/^(\[[^\]\n]*\]\s*)?<circus[ >]/.test(text.trim())) return undefined;
  return { id: messageId, time: meta["app.circus/time"], text };
}

export default function addReactions(core: Core) {
  async function chatOf(context: Context) {
    const chat = await core.ownChat(context);
    if (!chat) throw refusal("not_found", "only the agent of a chat in Circus can react", "run it as that agent");
    return chat;
  }

  /** The messages of the user from the last one back. */
  async function* messagesOf({ agent, session }: Chat) {
    let before: string | undefined;
    for (let part = 0; part < MOST_PARTS; part++) {
      const page = await core.host("POST", `/agents/${encodeURIComponent(agent)}/history`, { session, before });
      for (const update of page.updates.toReversed()) {
        const message = readMessage(update);
        if (message) yield message;
      }
      before = page.before;
      if (!before) return;
    }
  }

  async function reactionsOf(chat: Chat) {
    const entries = await core.host("GET", `/entries?${new URLSearchParams({ ...chat, type: TYPE })}`);
    const last = new Map<string, Reaction>();
    for (const { data } of entries) last.set(`${data.from} ${data.message}`, data);
    return (from: string, message: string) => last.get(`${from} ${message}`)?.emoji || undefined;
  }

  async function put(emoji: string, to: string | undefined, context: Context) {
    const chat = await chatOf(context);
    for await (const { id, text } of messagesOf(chat)) {
      if (to && id !== to) continue;
      const data: Reaction = { message: id, from: "agent", emoji };
      await core.host("POST", "/entries", { ...chat, type: TYPE, data });
      return { id, text: text.replace(/\s+/g, " ").trim().slice(0, START) };
    }
    if (to) throw refusal("not_found", `the user wrote no message ${to}`, "see circus emoji messages");
    throw refusal("not_found", "the user wrote nothing in this chat yet");
  }

  const to = { value: "ID", description: "Another message than the last one, from circus emoji messages" };
  core.addCommand("emoji messages", {
    description: `List the last ${LISTED} messages of the user in your chat with their IDs and your reactions`,
    async run(_, context) {
      const chat = await chatOf(context);
      const emojiOf = await reactionsOf(chat);
      const messages = [];
      for await (const { id, time, text } of messagesOf(chat)) {
        const start = text.replace(/\s+/g, " ").trim().slice(0, START);
        messages.push({ id, time, text: start, reaction: emojiOf("agent", id) });
        if (messages.length === LISTED) break;
      }
      const lines = messages.map(({ id, text, reaction }) => [id, reaction, text].filter(Boolean).join("  "));
      return { text: lines.join("\n") || "The user wrote nothing yet.", json: { messages } };
    },
  });
  core.addCommand("emoji react <emoji>", {
    description: "Put an emoji on the last message of the user. It takes the place of your earlier one there",
    options: { to },
    async run({ emoji: given, to }, context) {
      const emoji = readEmoji(given.trim());
      const message = await put(emoji, to, context);
      return { text: `${emoji} is on: ${message.text}`, json: { emoji, message } };
    },
  });
  core.addCommand("emoji remove", {
    description: "Take your emoji off the last message of the user",
    options: { to },
    async run({ to }, context) {
      const message = await put("", to, context);
      return { text: `No emoji of yours is on: ${message.text}`, json: { message } };
    },
  });
}
