// The sounds of spoken messages on this computer. The player of an old message needs no second payment.
import { readdir, readFile, rm, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join as pathOf } from "node:path";

import { writeFileWhole } from "./core-json.ts";
import type { Sound } from "./core-voices.ts";
import { joinSounds } from "./core-joined.ts";

const FOLDER = pathOf(homedir(), ".circus", "speech");
const KEPT = 1000;
const TYPES = ["mp3", "wav"] as const;

export async function find(id: string): Promise<Sound | undefined> {
  for (const type of TYPES) {
    const bytes = await readFile(pathOf(FOLDER, `${id}.${type}`)).catch(() => undefined);
    if (bytes) return { bytes, type };
  }
}

export async function keep(id: string, { bytes, type }: Sound) {
  await writeFileWhole(pathOf(FOLDER, `${id}.${type}`), bytes);
  const names = await readdir(FOLDER);
  if (names.length <= KEPT) return;
  const files = await Promise.all(
    names.map(async (name) => ({ name, time: (await stat(pathOf(FOLDER, name)).catch(() => undefined))?.mtimeMs ?? 0 })),
  );
  const old = files.sort((a, b) => b.time - a.time).slice(KEPT);
  await Promise.all(old.map(({ name }) => rm(pathOf(FOLDER, name), { force: true })));
}

/** The names of the kept sounds that begin with this. */
export async function list(start: string) {
  const names = await readdir(FOLDER).catch(() => []);
  return names.filter((name) => name.startsWith(start)).map((name) => name.replace(/\.\w+$/, ""));
}

/**
 * Makes one kept sound of several. Without keepsParts they go. Gives nothing when one is not there or when they do not fit
 * together.
 */
export async function join(id: string, parts: string[], keepsParts = false): Promise<Sound | undefined> {
  const found = await Promise.all(parts.map(find));
  const sound = found.every((part) => part !== undefined) ? joinSounds(found) : undefined;
  if (!sound) return;
  await keep(id, sound);
  if (!keepsParts) await Promise.all(parts.map((part, index) => rm(pathOf(FOLDER, `${part}.${found[index]!.type}`), { force: true })));
  return sound;
}
