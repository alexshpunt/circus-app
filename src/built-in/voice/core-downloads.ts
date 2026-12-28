// Models of this computer: how they come from the network, how far a download is, and how they go away. The files tell
// everything, so another process of the host knows a download too.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, open, rename, rm, stat, utimes, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import { refusal } from "./core-types.ts";

export const FOLDER = join(process.env.XDG_DATA_HOME || join(homedir(), ".local", "share"), "circus", "voice");
/** A download that wrote nothing for so long is over. */
const STILL_MS = 60_000;
const LONGEST_MS = 60 * 60_000;
const ALIVE_MS = 10_000;
const INSTALL_MS = 10 * 60_000;

export const run = promisify(execFile);

export type Part = { file: string; bytes: number; sha256: string; url: string };
export type Model = {
  id: string;
  name: string;
  about: string;
  parts: Part[];
  /** The only file of the model. Without it the model is a folder with its parts. */
  file?: string;
  /** Gets the program that runs the model. `bytes`: what this takes from the network. */
  program?: { bytes: number; install(folder: string): Promise<void> };
};

export const factsOf = (path: string) => stat(path).catch(() => undefined);
export const pathOf = ({ id, file }: Model) => join(FOLDER, file ?? id);
const draftOf = ({ id }: Model) => join(FOLDER, `${id}.part`);
const megabytes = (bytes: number) => Math.round(bytes / 1e6);
const sizeOf = ({ parts, program }: Model) => parts.reduce((sum, { bytes }) => sum + bytes, program?.bytes ?? 0);

/** The bytes in the parts of a download that goes on. */
async function loadedOf(model: Model) {
  const draft = draftOf(model);
  const places = [draft, ...model.parts.map(({ file }) => join(draft, file))];
  const [folder, ...files] = await Promise.all(places.map(factsOf));
  if (!folder) return;
  const last = Math.max(...[folder, ...files].map((facts) => facts?.mtimeMs ?? 0));
  if (Date.now() - last < STILL_MS) return files.reduce((sum, facts) => sum + (facts?.size ?? 0), 0);
}

export const list = (models: Model[]) =>
  Promise.all(
    models.map(async (model) => {
      const isReady = Boolean(await factsOf(pathOf(model)));
      const loaded = isReady ? undefined : await loadedOf(model);
      return {
        id: model.id,
        name: model.name,
        about: model.about,
        megabytes: megabytes(sizeOf(model)),
        isReady,
        ...(loaded !== undefined && { loaded: megabytes(loaded) }),
      };
    }),
  );

/** Ends early when somebody takes the file away. */
async function get({ file: name, url, sha256 }: Part, folder: string) {
  const file = await open(join(folder, name), "wx");
  try {
    const answer = await fetch(url, { signal: AbortSignal.timeout(LONGEST_MS) });
    if (!answer.ok || !answer.body) throw refusal("download_failed", `The server answered ${answer.status}.`);
    const sum = createHash("sha256");
    for await (const bytes of answer.body) {
      if (!(await file.stat()).nlink) return;
      sum.update(bytes);
      await file.writeFile(bytes);
    }
    if (sum.digest("hex") !== sha256) throw refusal("download_failed", "The file came damaged. Try again.");
  } finally {
    await file.close();
  }
}

/** Puts a package of npm into the folder. Its scripts do not run: the libraries of these packages come ready. */
export async function installPackage(folder: string, name: string) {
  await writeFile(join(folder, "package.json"), '{ "private": true }\n');
  const wanted = ["install", "--no-audit", "--no-fund", "--ignore-scripts", "--save-exact", name];
  await run("npm", wanted, { cwd: folder, timeout: INSTALL_MS });
}

/** An installer writes in its own places, so the folder gets a new time while it works. */
async function install({ program }: Model, draft: string) {
  const alive = setInterval(() => utimes(draft, new Date(), new Date()).catch(() => {}), ALIVE_MS);
  try {
    await program?.install(draft);
  } finally {
    clearInterval(alive);
  }
}

/** Ends when the model is ready. `cancel` takes the folder of the download away, and that ends it. */
export async function download(model: Model) {
  if (await factsOf(pathOf(model))) return;
  if ((await loadedOf(model)) !== undefined) throw refusal("busy", `${model.name} is on its way already`);
  const draft = draftOf(model);
  await rm(draft, { recursive: true, force: true });
  await mkdir(draft, { recursive: true });
  const { ino } = await stat(draft);
  // After `cancel` another download can own the name.
  const isOurs = async () => (await factsOf(draft))?.ino === ino;
  try {
    for (const part of model.parts) {
      if (!(await isOurs())) return;
      await get(part, draft);
    }
    if (!(await isOurs())) return;
    await install(model, draft);
    if (!(await isOurs())) return;
    if (model.file) {
      await rename(join(draft, model.file), pathOf(model));
      await rm(draft, { recursive: true });
    } else await rename(draft, pathOf(model));
  } catch (error: any) {
    if (!(await isOurs())) return;
    await rm(draft, { recursive: true, force: true });
    if (error.kind) throw error;
    console.error(error);
    throw refusal("download_failed", `The download of ${model.name} stopped. Try again.`);
  }
}

export const cancel = (model: Model) => rm(draftOf(model), { recursive: true, force: true, maxRetries: 3 });

export async function remove(model: Model) {
  await cancel(model);
  await rm(pathOf(model), { recursive: true, force: true });
}
