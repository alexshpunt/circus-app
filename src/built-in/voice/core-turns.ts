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

  const isReady = (id: string, place?: string) =>
    !!place && findKey(id, { key: place }).then(Boolean, () => false);
  const placeOf = (id: string, settings: any) => settings[id]?.key ?? settings.turns?.key;
  async function show() {
    const settings = await read();
    const { judge: id = AGENT, chime = true } = settings.turns ?? {};
    const judges = await Promise.all(
      JUDGES.map(async ({ id, name }) => ({ id, name, isReady: await isReady(id, placeOf(id, settings)) })),
    );
    const text = `The end of a thought: ${id === NOBODY ? "a pause" : id}. The sound when words go: ${chime ? "on" : "off"}.`;
    return { text, json: { judge: id, chime, judges } };
  }

  core.addCommand("voice turns [judge]", {
    description: `Show or choose who tells in a voice conversation that the user finished the thought: ${IDS}. The agent gets each piece at once, and it is the first choice. With nobody a pause does. A service gets the words of the user`,
    options: {
      key: { value: "KEY", description: "The key. It is kept apart from the settings" },
      "key-from": { value: "PLACE", description: "`env:NAME` for a variable, or `pi` for the key that Pi has" },
      chime: { value: "on|off", description: "The quiet sound when words of the user went to the agent" },
    },
    async run({ judge: id, key, "key-from": from, chime }: { judge?: string; key?: string; "key-from"?: string; chime?: string }) {
      if (chime !== undefined && chime !== "on" && chime !== "off") throw refusal("usage", "--chime is on or off");
      let place: string | undefined;
      if (id && id !== AGENT && id !== NOBODY) {
        if (key) await core.keys.set(id, key);
        place = key ? "saved" : (from ?? placeOf(id, await read()));
        if (!place) throw refusal("usage", `${id} needs a --key or --key-from`);
        // The choice stays only when the service answers.
        await judge(id, place, "Yes.");
      }
      const next = { ...(id && { judge: id }), ...(place && { key: place }), ...(chime && { chime: chime === "on" }) };
      if (Object.keys(next).length) await change((settings) => ({ ...settings, turns: { ...settings.turns, ...next } }));
      return show();
    },
  });
  core.addCommand("voice finished <text>", {
    description: "Tell whether these words of the user are a finished thought",
    async run({ text }: { text: string }) {
      const { turns } = await read();
      if (!JUDGES.some(({ id }) => id === turns?.judge)) throw refusal("not_ready", "nobody decides it", "run `circus voice turns typesafe`");
      const probability = await judge(turns.judge, turns.key, text);
      const isFinished = probability >= SURE;
      return { text: isFinished ? "Finished." : "Not finished.", json: { isFinished, probability } };
    },
  });
}
