// `circus voice say`: an agent says a short message aloud. The message is an entry in the history of its chat, and an open
// window of Circus speaks it and answers with a second entry, see speaker.js. So an agent on another machine is heard
// where the user sits. `circus voice speech` has the settings, and with `circus voice speak` the window gets the sound.
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

import { createFindKey } from "./core-keys.ts";
import { SERVICES } from "./core-services.ts";
import { FASTEST, FILE, SLOWEST, change, isSpeed, read } from "./core-settings.ts";
import type { Settings, Speech } from "./core-settings.ts";
import * as sounds from "./core-sounds.ts";
import { SPEAKERS, listSpeakers } from "./core-speakers.ts";
import { refusal } from "./core-types.ts";
import type { Context, Core } from "./core-types.ts";
import { listModels, makeSound } from "./core-voices.ts";
import type { VoiceModel } from "./core-voices.ts";

const MESSAGE = "speech";
const STATE = "speech-state";
/** Most texts sound after two seconds. An agent does not wait longer than this. */
const WAIT_MS = 6000;
const LOOK_MS = 200;
const MOST_LETTERS = 1000;
/** The name of a sound that the user read aloud begins so, see speaker.js. */
const READING = "read-";
const TYPES = { mp3: "audio/mpeg", wav: "audio/wav" };

type State = { id: string; state: "speaking" | "waits" | "off" | "idle" | "early" | "failed"; reason?: string };
type Changes = { on?: boolean; off?: boolean; model?: string; voice?: string; speed?: string; };

const NOBODY = `get a model with \`circus voice download ${SPEAKERS[0].id}\`, or set up a service with \`circus voice connect\``;
const IN_CHAT = "The text is in the chat.";
/** What the agent reads. It decides from this whether the user knows the message now. */
const RESULTS: Record<State["state"], (state: State) => string> = {
  speaking: () => "Spoken. It is in the chat too, so do not write it again.",
  waits: () => "Waits: another agent speaks, or the user records.",
  off: () => `Not spoken: the user turned off speech. ${IN_CHAT}`,
  idle: () => "Not spoken: there is no voice conversation, and the text is not in the chat. Write it in your answer. Do not run `circus voice say` again until the user begins a conversation.",
  early: () => "Not spoken: the user spoke on before the first word, so this answer came too early. It is not in the chat either. The next words of the user come to you now. Answer everything together, when the thought is complete.",
  failed: ({ reason }) => `Not spoken: ${reason} ${IN_CHAT}`,
};

function readText(text: string) {
  const words = text.trim();
  if (!words) throw refusal("usage", "there is nothing to say", 'write the text, such as circus voice say "The tests passed."');
  if (words.length > MOST_LETTERS) {
    throw refusal("usage", `the text has ${words.length} letters, and ${MOST_LETTERS} is the most`, "say the result in one or two sentences, and write the rest");
  }
  return words;
}

/** What the user chose, as far as it is there. Another model never speaks in place of the chosen one, it is only offered. */
async function speechOf(settings: Settings) {
  const { isOn = false, model: wanted, voice, speed = 1 } = settings.speech ?? {};
  const models = await listModels(settings);
  const chosen = models.find(({ id }) => id === wanted);
  const model = chosen ?? models[0];
  const isKnown = model && voice && (model.isOpen || model.voices.some(({ id }) => id === voice));
  return { isOn: Boolean(isOn && chosen), model: model?.id, voice: isKnown ? voice : model?.voices[0].id, speed, models };
}

function findModel(models: VoiceModel[], id: string) {
  const model = models.find((model) => model.id === id);
  if (model) return model;
  const hint = models.length ? `choose one of ${models.map(({ id }) => id).join(", ")}` : NOBODY;
  throw refusal("not_found", `there is no voice model ${id}`, hint);
}

function checkVoice({ name, voices, isOpen }: VoiceModel, voice: string) {
  if (isOpen || voices.some(({ id }) => id === voice)) return voice;
  throw refusal("not_found", `${name} has no voice ${voice}`, `choose one of ${voices.map(({ id }) => id).join(", ")}`);
}

async function readChanges({ on, off, model: wanted, voice, speed }: Changes, settings: Settings): Promise<Partial<Speech>> {
  const known = await speechOf(settings);
  if (on && off) throw refusal("usage", "--on and --off exclude each other");
  if (speed && !isSpeed(Number(speed))) {
    throw refusal("usage", `--speed is a number from ${SLOWEST} to ${FASTEST}`);
  }
  if (on && !known.models.length) throw refusal("not_ready", "nobody can speak yet", NOBODY);
  const id = wanted ?? known.model;
  const model = id || voice ? findModel(known.models, id ?? "") : undefined;
  return {
    ...settings.speech,
    isOn: known.isOn,
    ...(model && { model: model.id, voice: voice ? checkVoice(model, voice) : model.id === known.model ? known.voice : model.voices[0].id }),
    ...((on || off) && { isOn: Boolean(on) }),
    ...(speed && { speed: Number(speed) }),
  };
}

async function show() {
  const settings = await read();
  const { models, ...speech } = await speechOf(settings);
  const services = SERVICES.map(({ id, name, keyPage }) => ({
    id,
    name,
    keyPage,
    address: settings[id]?.address,
    speechModel: settings[id]?.speechModel,
    voices: settings[id]?.voices,
    isReady: models.some(({ service }) => service === id),
  }));
  const rows = models.flatMap(({ id, voices }) => [
    `  ${id === speech.model ? "*" : " "} ${id}`,
    ...voices.map((voice) => `      ${id === speech.model && voice.id === speech.voice ? "*" : " "} ${voice.id}${voice.id === voice.name ? "" : ` (${voice.name})`}`),
  ]);
  const text = [
    `Agents ${speech.isOn ? "can speak" : "only write"}.`,
    `Speed: ${speech.speed}.`,
    rows.length ? `\nModels and voices:\n${rows.join("\n")}` : `\nNobody can speak yet: ${NOBODY}.`,
    `\nSettings: ${FILE}`,
  ].join("\n");
  return { text, json: { ...speech, file: FILE, models, here: await listSpeakers(), services } };
}

export default function addSpeech(core: Core) {
  const findKey = createFindKey(core.keys);

  async function say({ text: given }: { text: string }, context: Context) {
    const text = readText(given);
    const chat = await core.ownChat(context);
    if (!chat) throw refusal("not_found", "only the agent of a chat in Circus can speak", "run it as that agent");
    const id = randomUUID();
    await core.host("POST", "/entries", { ...chat, type: MESSAGE, data: { id, text } });
    const path = `/entries?${new URLSearchParams({ ...chat, type: STATE })}`;
    const end = Date.now() + WAIT_MS;
    let state: State | undefined;
    while (!state && Date.now() < end) {
      await sleep(LOOK_MS);
      const entries: { data: State }[] = await core.host("GET", path);
      state = entries.findLast(({ data }) => data.id === id)?.data;
    }
    const told = state ? RESULTS[state.state](state) : `Not heard yet. ${IN_CHAT}`;
    return { text: told, json: { id, state: state?.state ?? null, text: told } };
  }

  async function speak({ text: given, id, kept, parts, "keep-parts": keepsParts, model: wanted, voice }: { text: string; id?: string; kept?: boolean; parts?: string; "keep-parts"?: boolean; model?: string; voice?: string }) {
    const ids = parts?.split(",") ?? [];
    if ([id, ...ids].some((name) => name !== undefined && !/^[\w-]{1,80}$/.test(name))) throw refusal("usage", "--id and --parts have only letters, digits, - and _");
    let sound = id && ((await sounds.find(id)) ?? (ids.length ? await sounds.join(id, ids, keepsParts) : undefined));
    if (!sound && kept) throw refusal("not_found", "this computer has no sound of this message", "leave out --kept to make it");
    if (!sound) {
      // Only here: a kept sound, or one from kept parts, can have more words than a service takes at once.
      const text = readText(given);
      const settings = await read();
      const speech = await speechOf(settings);
      const model = findModel(speech.models, wanted ?? speech.model ?? "");
      const chosen = voice ?? (model.id === speech.model ? speech.voice! : model.voices[0].id);
      sound = await makeSound(model, checkVoice(model, chosen), text, settings, findKey);
      if (id) await sounds.keep(id, sound);
    }
    const { said } = sound;
    const kilobytes = Math.round(sound.bytes.length / 1000);
    return {
      text: `${kilobytes} KB of sound.${said ? ` The voice used other words: ${said}` : ""}`,
      json: { data: sound.bytes.toString("base64"), mimeType: TYPES[sound.type], ...(said && { said }) },
    };
  }

  core.addCommand("voice say <text>", {
    description: "Say one or two sentences aloud to the user of this chat, only during a voice conversation. Outside of one it does nothing",
    run: say,
  });
  core.addCommand("voice speech", {
    description: "Show or change whether and how agents speak on this computer",
    options: {
      on: { description: "Let agents speak" },
      off: { description: "Let agents only write" },
      model: { value: "MODEL", description: "The model that speaks" },
      voice: { value: "VOICE", description: "One of its voices" },
      speed: { value: "NUMBER", description: "1 is the usual speed" },
    },
    async run(changes: Changes) {
      if (Object.values(changes).some((value) => value !== undefined && value !== false)) {
        await change(async (settings) => ({ ...settings, speech: await readChanges(changes, settings) }));
      }
      return show();
    },
  });
  core.addCommand("voice speak <text>", {
    description: "Make the sound of a text for the window of Circus. A service gets paid for it, and a model of this computer is free",
    options: {
      id: { value: "ID", description: "Keep the sound under this name, and give a kept one again" },
      kept: { description: "Only a kept sound, so nobody gets paid and no text leaves the computer" },
      parts: { value: "IDS", description: "Kept sounds, with commas between them, that make this text together. They become the sound of --id" },
      "keep-parts": { description: "Keep the parts too, because a later text can begin with the same ones" },
      model: { value: "MODEL", description: "Another model than the chosen one" },
      voice: { value: "VOICE", description: "Another voice than the chosen one" },
    },
    run: speak,
  });
  core.addCommand("voice kept", {
    description: "List the sounds of texts that the user read aloud and that this computer still has",
    async run() {
      const ids = await sounds.list(READING);
      return { text: `${ids.length} sounds are kept.`, json: { ids } };
    },
  });
}
