// The models that speak, and the sound of one text. Each comes from a service that the user has a key for, or runs here.
import type { FindKey } from "./core-keys.ts";
import hasSameWords from "./core-same-words.ts";
import { addressOf, ask, SERVICES } from "./core-services.ts";
import type { Choice, Settings } from "./core-settings.ts";
import { readAloud } from "./core-realtime.ts";
import { SPEAKERS, listSpeakers, speakHere } from "./core-speakers.ts";
import { toWav } from "./core-wav.ts";
import { refusal } from "./core-types.ts";

const WAIT_MS = 60_000;
/** The services give sound without a header in this form. */
const RATE = 24_000;

export type Voice = { id: string; name: string };
/** The service of the models that run here. */
export const HERE = "here";
/** `minute` is the price in dollars for a minute of speech. `about`: what the user must know. `isOpen`: the service knows more voices than these. */
export type VoiceModel = { id: string; service: string; name: string; about?: string; minute?: number; isOpen?: boolean; voices: Voice[] };
/** `said`: the words of the voice, if they are known and other than the text. */
export type Sound = { bytes: Buffer; type: "mp3" | "wav"; said?: string };

const named = (...names: string[]) => names.map((name) => ({ id: name.toLowerCase(), name }));

const MODELS: VoiceModel[] = [
  {
    id: "elevenlabs/eleven-v4-turbo",
    service: "openrouter",
    name: "ElevenLabs v4 Turbo",
    minute: 0.03,
    isOpen: true,
    voices: [
      { id: "3EuKHIEZbSzrHGNmdYsx", name: "Nikolay" },
      { id: "ymDCYd8puC7gYjxIamPt", name: "Marina" },
      ...named("Sarah", "Jessica", "George", "Liam"),
    ],
  },
  {
    id: "google/gemini-3.8-flash-tts",
    service: "openrouter",
    name: "Gemini 3.8 Flash TTS",
    voices: ["Kore", "Puck", "Zephyr"].map((name) => ({ id: name, name })),
  },
  {
    id: "gpt-realtime-2.1-mini",
    service: "openai",
    name: "GPT Realtime 2.1 mini",
    about: "Sounds natural, but can say a text in other words.",
    minute: 0.024,
    voices: named("Marin", "Coral", "Cedar", "Ash"),
  },
];

/** The models of this computer and those of the services that are set up. */
export async function listModels(settings: Settings): Promise<VoiceModel[]> {
  const { speechModel, voices = [], address }: Choice = settings.server ?? {};
  const own = speechModel && address && voices.length > 0;
  const ready = (await listSpeakers()).filter(({ isReady }) => isReady).map(({ id }) => id);
  return [
    ...SPEAKERS.filter(({ id }) => ready.includes(id)).map(({ id, name, about, voices }) => ({ id, name, about, voices, service: HERE })),
    ...MODELS.filter(({ service }) => settings[service]?.key),
    ...(own ? [{ id: speechModel, service: "server", name: speechModel, voices: voices.map((id) => ({ id, name: id })) }] : []),
  ];
}

export async function makeSound(model: VoiceModel, voice: string, text: string, settings: Settings, findKey: FindKey): Promise<Sound> {
  if (model.service === HERE) return speakHere(model.id, voice, text);
  const service = SERVICES.find(({ id }) => id === model.service)!;
  const choice: Choice = settings[service.id];
  const key = await findKey(service.id, choice);
  if (service.id === "openai") {
    const { pcm, said } = await readAloud(service, model.id, voice, text, key!);
    return { bytes: toWav(pcm, RATE), type: "wav", said: hasSameWords(text, said) ? undefined : said };
  }
  // Gemini gives only sound without a header.
  const isRaw = model.id.startsWith("google/");
  const body = JSON.stringify({ model: model.id, input: text, voice, response_format: isRaw ? "pcm" : "mp3" });
  const answer = await ask(service, `${addressOf(service.id, choice)}/audio/speech`, key, WAIT_MS, body);
  const bytes = Buffer.from(await answer.arrayBuffer());
  if (!bytes.length) throw refusal("service_failed", `${service.name} gave no sound.`);
  return isRaw ? { bytes: toWav(bytes, RATE), type: "wav" } : { bytes, type: "mp3" };
}
