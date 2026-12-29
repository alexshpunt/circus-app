// The file with the choices. People and agents can edit it, and the next recording follows it.
import { homedir } from "node:os";
import { join } from "node:path";

import { readJson, writeJson } from "./core-json.ts";
import { refusal } from "./core-types.ts";

export const NOBODY = "nobody";
export const SLOWEST = 0.5;
export const FASTEST = 3;
export const FILE = join(homedir(), ".circus", "voice.json");

export type Choice = {
  /** Turns recordings into text. */
  model?: string;
  /** Only for an own server: the model that speaks and the names of its voices. */
  speechModel?: string;
  voices?: string[];
  /** Only for an own server. */
  address?: string;
  /** Where the key is: `saved`, `env:NAME` or `pi`. Never the key itself. */
  key?: string;
};
/** How agents speak. */
export type Speech = {
  isOn: boolean;
  model: string;
  voice: string;
  /** 1 is the usual speed. */
  speed: number;
  /** Where agents speak: in the chat that the user looks at, or in all. */
  chats: "open" | "all";
};
export type Settings = {
  /** `nobody`, a model or a service. */
  used: string;
  /** Such as `ru`. Helps a service with speech in several languages. */
  languages: string[];
  /** Names and terms that a service would write in another way. */
  words: string[];
  /** Tells a service what the recordings are like. */
  hint: string;
  /** Nothing before the user chooses it. */
  speech?: Partial<Speech>;
  [service: string]: any;
};

const FIRST: Settings = { used: NOBODY, languages: [], words: [], hint: "" };

export const isSpeed = (speed: unknown) => typeof speed === "number" && speed >= SLOWEST && speed <= FASTEST;

export async function read(): Promise<Settings> {
  const settings = await readJson(FILE, FIRST);
  for (const name of ["languages", "words"]) {
    const list = settings[name];
    if (!Array.isArray(list) || !list.every((item) => typeof item === "string")) {
      throw refusal("bad_settings", `${name} in ${FILE} must be a list of texts`, "correct the file");
    }
  }
  const { speed = 1, chats = "open" } = settings.speech ?? {};
  if (!isSpeed(speed)) {
    throw refusal("bad_settings", `speed in ${FILE} must be a number from ${SLOWEST} to ${FASTEST}`, "correct the file");
  }
  if (chats !== "open" && chats !== "all") {
    throw refusal("bad_settings", `chats in ${FILE} must be "open" or "all"`, "correct the file");
  }
  return settings;
}

let last: Promise<unknown> = Promise.resolve();

/** One after the other, so that two changes at once both stay. */
export function change(next: (settings: Settings) => Settings | Promise<Settings>) {
  const done = last.then(async () => writeJson(FILE, await next(await read())));
  last = done.catch(() => {});
  return done;
}
