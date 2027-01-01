// The models that turn recordings into text on this computer, with transcribe.cpp.
import { mkdir, rename, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { FOLDER, factsOf, installPackage, pathOf, run } from "./core-downloads.ts";
import type { Model } from "./core-downloads.ts";
import { clean } from "./core-services.ts";
import { refusal } from "./core-types.ts";

const ENGINE = "transcribe-cpp@0.6.0";
const ENGINE_FOLDER = join(FOLDER, "engine-0.6.0");
const WORKER = join(dirname(fileURLToPath(import.meta.url)), "core-local.ts");
/** The slowest model needs less than the length of the recording on an old processor. */
const START_MS = 120_000;
const SPEED = 3;

const page = (name: string, version: string, file: string) =>
  `https://huggingface.co/handy-computer/${name}-gguf/resolve/${version}/${file}`;

/** All of them share the program, so it stays when a model goes. */
const model = (id: string, name: string, about: string, bytes: number, sha256: string, url: string): Model => {
  const file = `${id}.gguf`;
  return { id, name, about, file, parts: [{ file, bytes, sha256, url }], program: { bytes: 0, install: installEngine } };
};

export const MODELS = [
  model(
    "gigaam-v4",
    "GigaAM v4",
    "Russian and English. The fewest mistakes in Russian, and the fastest here.",
    255_076_352,
    "debd6179b9948beba5c60c0944285e577f732610dd50dee1233884e4b46e3e29",
    page("gigaam-v4-e2e-rnnt", "442d9ac7b0e71f6db48ad8021600a51bf48509c8", "gigaam-v4-e2e-rnnt-Q8_0.gguf"),
  ),
  model(
    "parakeet-v3",
    "Parakeet v3",
    "25 European languages, also Russian.",
    739_508_576,
    "5859f77944efcd8eafa23a6350731960b2b55b2203df51f319665c807d802cc7",
    page("parakeet-tdt-0.6b-v3", "d8d8c32cb2017c57e5307767343e97870f8a7f53", "parakeet-tdt-0.6b-v3-Q8_0.gguf"),
  ),
  model(
    "whisper-turbo",
    "Whisper large v3 turbo",
    "99 languages. Slow without a graphics card.",
    886_381_728,
    "257aa7ec9121c22c167d5e2c49e3e76b4ba0e6e27ebc13074eba0a80f8190220",
    page("whisper-large-v3-turbo", "18ada752005f5fddef499256f9a458d0b37a203a", "whisper-large-v3-turbo-Q8_0.gguf"),
  ),
];

async function installEngine() {
  if (await factsOf(join(ENGINE_FOLDER, "node_modules", "transcribe-cpp"))) return;
  const draft = `${ENGINE_FOLDER}.${process.pid}`;
  await rm(draft, { recursive: true, force: true });
  await mkdir(draft, { recursive: true });
  try {
    await installPackage(draft, ENGINE);
    await rename(draft, ENGINE_FOLDER);
  } catch (error: any) {
    await rm(draft, { recursive: true, force: true });
    if (await factsOf(ENGINE_FOLDER)) return;
    console.error(error);
    throw refusal("download_failed", "The program for the models could not be installed.", "look at agents.log");
  }
}

export async function transcribe(id: string, recording: string, seconds: number) {
  const model = MODELS.find((model) => model.id === id)!;
  const { name } = model;
  if (!(await factsOf(pathOf(model)))) {
    throw refusal("not_ready", `${name} is not on this computer`, `run \`circus voice download ${id}\``);
  }
  await installEngine();
  try {
    const { stdout } = await run(process.execPath, [WORKER, ENGINE_FOLDER, pathOf(model), recording], {
      timeout: Math.round(START_MS + seconds * SPEED * 1000),
      maxBuffer: 16 * 1024 * 1024,
    });
    return clean(JSON.parse(stdout.slice(stdout.lastIndexOf('{"text"'))).text);
  } catch (error: any) {
    console.error(error);
    throw refusal("model_failed", `${name} ${error.killed ? "took too long" : "failed"}.`, "look at agents.log");
  }
}
