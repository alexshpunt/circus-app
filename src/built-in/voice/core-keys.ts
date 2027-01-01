// Where the key of a service comes from: the keys that the user saved, a variable of the environment or Pi.
import { homedir } from "node:os";
import { join } from "node:path";

import { readJson } from "./core-json.ts";
import { FILE } from "./core-settings.ts";
import type { Choice } from "./core-settings.ts";
import { refusal } from "./core-types.ts";
import type { Core } from "./core-types.ts";

const PI_KEYS = join(homedir(), ".pi", "agent", "auth.json");

/** Resolves with the key at the place that the settings name. An own server can do without one. */
export type FindKey = (service: string, choice: Choice) => Promise<string | undefined>;

async function readFromPi(service: string) {
  const { type, key } = (await readJson(PI_KEYS, {}))[service] ?? {};
  if (type !== "api_key" || typeof key !== "string" || key.startsWith("!")) return undefined;
  return key.startsWith("$") ? process.env[key.slice(1).replace(/^\{|\}$/g, "")] : key;
}

export const createFindKey = (saved: Core["keys"]): FindKey => async (service, { key: place }) => {
  if (!place) return undefined;
  const name = /^env:(\w+)$/.exec(place)?.[1];
  if (!name && place !== "saved" && place !== "pi") {
    const hint = "write `saved`, `env:NAME` or `pi`. A key itself must not be in this file";
    throw refusal("bad_settings", `the key of ${service} in ${FILE} is no place of a key`, hint);
  }
  const key = name ? process.env[name] : await (place === "pi" ? readFromPi(service) : saved.get(service));
  if (!key) throw refusal("no_key", `there is no key for ${service}`, `run \`circus voice connect ${service}\``);
  return key;
};
