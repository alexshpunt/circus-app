// The sounds of spoken messages on this computer. The player of an old message needs no second payment.
import { readdir, readFile, rm, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

import { writeFileWhole } from "./core-json.ts";
import type { Sound } from "./core-voices.ts";

const FOLDER = join(homedir(), ".circus", "speech");
const KEPT = 1000;
const TYPES = ["mp3", "wav"] as const;

export async function find(id: string): Promise<Sound | undefined> {
  for (const type of TYPES) {
    const bytes = await readFile(join(FOLDER, `${id}.${type}`)).catch(() => undefined);
    if (bytes) return { bytes, type };
  }
}

export async function keep(id: string, { bytes, type }: Sound) {
  await writeFileWhole(join(FOLDER, `${id}.${type}`), bytes);
  const names = await readdir(FOLDER);
  if (names.length <= KEPT) return;
  const files = await Promise.all(
    names.map(async (name) => ({ name, time: (await stat(join(FOLDER, name)).catch(() => undefined))?.mtimeMs ?? 0 })),
  );
  const old = files.sort((a, b) => b.time - a.time).slice(KEPT);
  await Promise.all(old.map(({ name }) => rm(join(FOLDER, name), { force: true })));
}
