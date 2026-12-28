// The models that speak on this computer. Each one is a folder with the program that runs it, and it works in a process
// of its own: a fault of the native code must not end the other extensions, and the memory is free again after it.
import { readdir, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { installPackage, list, pathOf, run } from "./core-downloads.ts";
import type { Model } from "./core-downloads.ts";
import { refusal } from "./core-types.ts";
import type { Sound, Voice } from "./core-voices.ts";
import { toWav } from "./core-wav.ts";

type Speaker = Model & {
  voices: Voice[];
  /** Hertz of the sound. */
  rate: number;
  /** The program with its arguments, which prints the sound with 16 bits. */
  command(folder: string, voice: string, text: string): Promise<string[]>;
  /** The words that it says. Without it, it says all. */
  hears?(text: string): string;
};

const WORKER = join(dirname(fileURLToPath(import.meta.url)), "core-supertonic.ts");
/** An old processor needs less than a minute for the longest text. */
const WAIT_MS = 120_000;
const MOST_BYTES = 64 * 1024 * 1024;

const hugging = (path: string) =>
  `https://huggingface.co/Supertone/supertonic-3/resolve/724fb5abbf5502583fb520898d45929e62f02c0b/${path}`;
const supertonicPart = (path: string, bytes: number, sha256: string) => ({
  file: path.slice(path.indexOf("/") + 1),
  bytes,
  sha256,
  url: hugging(path),
});

const SUPERTONIC: Speaker = {
  id: "supertonic-3",
  name: "Supertonic 3",
  about: "31 languages, also Russian with English words in it. Can put the stress on a wrong syllable.",
  parts: [
    supertonicPart("onnx/tts.json", 8253, "42078d3aef1cd43ab43021f3c54f47d2d75ceb4e75f627f118890128b06a0d09"),
    supertonicPart("onnx/unicode_indexer.json", 277_676, "9bf7346e43883a81f8645c81224f786d43c5b57f3641f6e7671a7d6c493cb24f"),
    supertonicPart("voice_styles/M1.json", 291_748, "e35604687f5d23694b8e91593a93eec0e4eca6c0b02bb8ed69139ab2ea6b0a5b"),
    supertonicPart("voice_styles/M3.json", 290_198, "ea1ac35ccb91b0d7ecad533a2fbd0eec10c91513d8951e3b25fbba99954e159b"),
    supertonicPart("voice_styles/F1.json", 292_046, "bbdec6ee00231c2c742ad05483df5334cab3b52fda3ba38e6a07059c4563dbc2"),
    supertonicPart("voice_styles/F3.json", 290_794, "12f6ef2573baa2defa1128069cb59f203e3ab67c92af77b42df8a0e3a2f7c6ab"),
    supertonicPart("onnx/duration_predictor.onnx", 3_700_147, "c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db"),
    supertonicPart("onnx/text_encoder.onnx", 36_416_150, "c7befd5ea8c3119769e8a6c1486c4edc6a3bc8365c67621c881bbb774b9902ff"),
    supertonicPart("onnx/vector_estimator.onnx", 256_534_781, "883ac868ea0275ef0e991524dc64f16b3c0376efd7c320af6b53f5b780d7c61c"),
    supertonicPart("onnx/vocoder.onnx", 101_424_195, "085de76dd8e8d5836d6ca66826601f615939218f90e519f70ee8a36ed2a4c4ba"),
  ],
  program: {
    bytes: 115_391_311,
    async install(folder) {
      await installPackage(folder, "onnxruntime-node@1.31.1");
      // The package has the libraries of all systems, and they are most of it.
      const libraries = join(folder, "node_modules", "onnxruntime-node", "bin", "napi-v6");
      for (const system of await readdir(libraries)) {
        if (system !== process.platform) await rm(join(libraries, system), { recursive: true });
      }
    },
  },
  voices: [
    { id: "M1", name: "Male 1" },
    { id: "M3", name: "Male 2" },
    { id: "F1", name: "Female 1" },
    { id: "F3", name: "Female 2" },
  ],
  rate: 44_100,
  command: async (folder, voice, text) => [process.execPath, WORKER, folder, voice, text],
};

const UV = "https://github.com/astral-sh/uv/releases/download/0.14.0/uv-";
const TORCH = "https://download-r2.pytorch.org/whl/cpu/torch-2.16.0";
/** PyTorch runs the model, and uv gets Python for it. Other systems have no ready PyTorch without a graphics card. */
const PYTHON: Record<string, { uv: [string, number, string]; torch: [string, number, string] }> = {
  "linux-x64": {
    uv: ["x86_64-unknown-linux-gnu", 17_300_110, "5ef099434875a9c9178db4c6d058b829f9b0619aaf9258ee38dec848acc216b9"],
    torch: ["+cpu-cp312-cp312-manylinux_2_28_x86_64.whl", 223_049_694, "3fbb45061f100b1ecc181ae0f4cae84f485569b51b59d069dff1127e2afb199e"],
  },
  "linux-arm64": {
    uv: ["aarch64-unknown-linux-gnu", 16_372_297, "8c02faed8eca1fba99194a9ee56c4795ff78d894bb28559cc2898257d7a88fef"],
    torch: ["+cpu-cp312-cp312-manylinux_2_28_aarch64.whl", 175_160_718, "674cea895e38e9fe44baeb95554083576266e5a3aaa8edf67d2b1d89439dc03e"],
  },
  "darwin-arm64": {
    uv: ["aarch64-apple-darwin", 14_761_448, "9f29a3f22aff771cb5695eb5e3f77e359177e6d09ea0278b0aa3928ec6b63fb1"],
    torch: ["-cp312-cp312-macosx_14_0_arm64.whl", 125_016_191, "c37a42e09e3cf742c4c17f7dd55bee2165025c4bc57162112e200f9dfa3f5af2"],
  },
};

const python = PYTHON[`${process.platform}-${process.arch}`];
const SPEAK = `
import sys, torch
from torch.package import PackageImporter
folder, voice, text, rate = sys.argv[1:]
torch.set_num_threads(4)
model = PackageImporter(folder + "/v5_5_ru.pt").load_pickle("tts_models", "model")
sound = model.apply_tts(text=text, speaker=voice, sample_rate=int(rate))
sound = sound / sound.abs().max().clamp(min=1e-6) * 0.85
sys.stdout.buffer.write((sound * 32767).to(torch.int16).numpy().tobytes())
`;

function createSilero({ uv, torch }: NonNullable<typeof python>): Speaker {
  const [uvName, uvBytes, uvSum] = uv;
  const [wheel, wheelBytes, wheelSum] = torch;
  const torchFile = `torch-2.16.0${wheel}`;
  return {
    id: "silero-5.5",
    name: "Silero 5.5",
    about: "Russian only, with the right stress. Leaves out numbers in digits and English words. Not for commercial use.",
    parts: [
      { file: "v5_5_ru.pt", bytes: 145_420_684, sha256: "50081637b602126ee06cb3bc8a744d25651d2da149ee8864b9a379bfdd934437", url: "https://models.silero.ai/models/tts/ru/v5_5_ru.pt" },
      { file: "uv.tar.gz", bytes: uvBytes, sha256: uvSum, url: `${UV}${uvName}.tar.gz` },
      { file: torchFile, bytes: wheelBytes, sha256: wheelSum, url: `${TORCH}${encodeURIComponent(wheel)}` },
    ],
    program: {
      // Python, NumPy and the small packages that PyTorch needs.
      bytes: 60_000_000,
      async install(folder) {
        const cache = join(folder, "cache");
        const env = { ...process.env, UV_CACHE_DIR: cache, UV_PYTHON_INSTALL_DIR: join(folder, "python"), UV_NO_CONFIG: "1" };
        const options = { cwd: folder, env, timeout: 10 * 60_000 };
        await run("tar", ["xzf", "uv.tar.gz", "--strip-components=1"], options);
        const uv = join(folder, "uv");
        await run(uv, ["python", "install", "--no-bin", "3.12"], options);
        const wanted = ["--python", await pythonOf(folder), "--target", "packages", `./${torchFile}`, "numpy==2.5.5"];
        await run(uv, ["pip", "install", ...wanted], options);
        for (const name of ["cache", "uv", "uvx", "uv.tar.gz", torchFile]) await rm(join(folder, name), { recursive: true, force: true });
      },
    },
    voices: ["Eugene", "Aidar", "Xenia", "Kseniya", "Baya"].map((name) => ({ id: name.toLowerCase(), name })),
    rate: 48_000,
    command: async (folder, voice, text) => [
      "env",
      `PYTHONPATH=${join(folder, "packages")}`,
      await pythonOf(folder),
      ...["-c", SPEAK, folder, voice, text, "48000"],
    ],
    hears: (text) => text.replace(/[\p{L}\p{N}]+/gu, (word) => (/^[а-яё]+$/i.test(word) ? word : "")).replace(/\s+/g, " ").trim(),
  };
}

/** uv names the folder after the version and the system. */
async function pythonOf(folder: string) {
  const names = await readdir(join(folder, "python"));
  return join(folder, "python", names.find((name) => name.startsWith("cpython-3.12."))!, "bin", "python3");
}

export const SPEAKERS: Speaker[] = [SUPERTONIC, ...(python ? [createSilero(python)] : [])];

export const listSpeakers = () => list(SPEAKERS);

export async function speakHere(id: string, voice: string, text: string): Promise<Sound> {
  const speaker = SPEAKERS.find((speaker) => speaker.id === id)!;
  const said = speaker.hears?.(text) ?? text;
  if (!/[\p{L}\p{N}]/u.test(said)) {
    throw refusal("usage", `${speaker.name} finds no words in this text that it can say.`);
  }
  try {
    const [program, ...words] = await speaker.command(pathOf(speaker), voice, text);
    const { stdout } = await run(program, words, { encoding: "buffer", timeout: WAIT_MS, maxBuffer: MOST_BYTES });
    return { bytes: toWav(stdout, speaker.rate), type: "wav", said: said === text ? undefined : said };
  } catch (error: any) {
    console.error(error);
    throw refusal("model_failed", `${speaker.name} ${error.killed ? "took too long" : "failed"}.`, "look at agents.log");
  }
}
