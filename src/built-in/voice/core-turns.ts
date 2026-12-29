// Who tells in a voice conversation that the user finished the thought: a pause, Jev, or the agent of the chat. Jev is a model
// that only decides, and it reads the words so far. The agent gets each piece of the speech at once.
import { createFindKey } from "./core-keys.ts";
import { ask } from "./core-services.ts";
import { change, NOBODY, read } from "./core-settings.ts";
import { refusal } from "./core-types.ts";
import type { Core } from "./core-types.ts";

const JUDGES = [
  { id: "typesafe", name: "TypeSafe", url: "https://api.typesafe.ai/v1/systemone", model: "jev-latest" },
  { id: "openrouter", name: "OpenRouter", url: "https://openrouter.ai/api/v1/systemone", model: "typesafe/jev-1.13" },
];
const AGENT = "agent";
const IDS = [NOBODY, AGENT, ...JUDGES.map(({ id }) => id)].join(", ");
const WAIT_MS = 3000;
/** Finished thoughts of the trial had 0.62 and more, and the others 0.27 and less. */
const SURE = 0.5;
const QUESTION = {
  type: "noul",
  instructions:
    "The user speaks to an AI assistant by voice and is silent now. The text is an automatic transcript, so its punctuation, also a period at the end, means nothing. Did the user finish the thought, so that the assistant should answer now?",
  criteria: {
    true: "The last thought is complete: a whole request, question, statement or short reply, or the user says that it is all",
    false: "The user stopped in the middle: the last sentence lacks its end, announces something that did not come yet, or asks to wait",
  },
};

export default function addTurns(core: Core) {
  const findKey = createFindKey(core.keys);

  async function judge(id: string, place: string | undefined, transcript: string) {
    const judge = JUDGES.find((judge) => judge.id === id);
    if (!judge) throw refusal("not_found", `there is no ${id}`, `choose one of ${IDS}`);
    const body = JSON.stringify({ model: judge.model, state: { transcript }, questions: { finished: QUESTION } });
    const answer = await ask(judge, judge.url, await findKey(id, { key: place }), WAIT_MS, body);
    const { answers } = (await answer.json().catch(() => ({}))) as any;
    const probability = answers?.finished?.noul;
    if (typeof probability !== "number") throw refusal("service_failed", `${judge.name} gave no decision.`);
    return probability;
  }

  core.addCommand("voice turns <judge>", {
    description: `Choose who tells in a voice conversation that the user finished the thought: ${IDS}. With nobody a pause does. The agent gets each piece at once. A service gets the words of the user`,
    options: {
      key: { value: "KEY", description: "The key. It is kept apart from the settings" },
      "key-from": { value: "PLACE", description: "`env:NAME` for a variable, or `pi` for the key that Pi has" },
    },
    async run({ judge: id, key, "key-from": from }: { judge: string; key?: string; "key-from"?: string }) {
      if (id === AGENT) await change((settings) => ({ ...settings, turns: { ...settings.turns, judge: AGENT } }));
      else if (id !== NOBODY) {
        if (key) await core.keys.set(id, key);
        const settings = await read();
        const place = key ? "saved" : (from ?? (settings[id]?.key ?? settings.turns?.key));
        if (!place) throw refusal("usage", `${id} needs a --key or --key-from`);
        // The choice stays only when the service answers.
        await judge(id, place, "Yes.");
        await change((settings) => ({ ...settings, turns: { judge: id, key: place } }));
      } else await change(({ turns: _, ...settings }) => settings as any);
      return { text: `The end of a thought: ${id === NOBODY ? "a pause" : id}.`, json: { judge: id } };
    },
  });
  core.addCommand("voice finished <text>", {
    description: "Tell whether these words of the user are a finished thought",
    async run({ text }: { text: string }) {
      const { turns } = await read();
      if (!turns?.judge || turns.judge === AGENT) throw refusal("not_ready", "nobody decides it", "run `hc voice turns typesafe`");
      const probability = await judge(turns.judge, turns.key, text);
      const isFinished = probability >= SURE;
      return { text: isFinished ? "Finished." : "Not finished.", json: { isFinished, probability } };
    },
  });
}
