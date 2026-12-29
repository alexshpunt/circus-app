// The small files that the extension keeps for the user.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import { refusal } from "./core-types.ts";

/** The object in the file, on top of `first`. Without the file, only `first`. */
export async function readJson(path: string, first: object): Promise<any> {
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch (error: any) {
    if (error.code === "ENOENT") return first;
    throw error;
  }
  try {
    return { ...first, ...JSON.parse(text) };
  } catch (error: any) {
    throw refusal("bad_settings", `${path} is not valid JSON: ${error.message}`, "correct the file");
  }
}

/** Nobody reads half a file, also after a crash. Only the user can read it. */
export async function writeFileWhole(path: string, content: string | Uint8Array) {
  await mkdir(dirname(path), { recursive: true });
  const draft = `${path}.${process.pid}`;
  await writeFile(draft, content, { mode: 0o600 });
  await rename(draft, path);
}

export const writeJson = (path: string, value: object) => writeFileWhole(path, `${JSON.stringify(value, null, 2)}\n`);
