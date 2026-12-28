// Speaks one text with Supertonic 3 and prints the sound: one channel with 16 bits. After the Python code of its makers.
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const [folder, voice, given] = process.argv.slice(2);
const { InferenceSession, Tensor } = createRequire(join(folder, "package.json"))("onnxruntime-node");

const STEPS = 8;
const SPEED = 1.05;
const LONGEST = 300;
const TAKEN = new RegExp(`\\S(?:.{0,${LONGEST - 2}}\\S)?(?=\\s|$)`, "gs");
const PAUSE_S = 0.3;
const PEAK = 0.85;

const readJson = async (name: string) => JSON.parse(await readFile(join(folder, name), "utf8"));
const load = (name: string) => InferenceSession.create(join(folder, `${name}.onnx`), { logSeverityLevel: 3 });
const floats = (values: ArrayLike<number>, dims: number[]) => new Tensor("float32", Float32Array.from(values), dims);
const ones = (length: number) => floats(new Float32Array(length).fill(1), [1, 1, length]);

/** Whole sentences, as many as the model takes at once. A longer sentence breaks between words. */
function split(text: string) {
  const pieces: string[] = [];
  const sentences = text.split(/(?<=[.!?…])\s+/).flatMap((sentence) => sentence.match(TAKEN) ?? [sentence]);
  for (const sentence of sentences) {
    const last = pieces.at(-1);
    if (last && last.length + sentence.length < LONGEST) pieces[pieces.length - 1] = `${last} ${sentence}`;
    else pieces.push(sentence);
  }
  return pieces;
}

function clean(text: string) {
  const words = text
    .normalize("NFKD")
    .replace(/\p{Extended_Pictographic}|[\u{1f1e6}-\u{1f1ff}\ufe0f\u200d♥☆♡©\\]/gu, "")
    .replace(/[–‑—]/g, "-")
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’´`]/g, "'")
    .replace(/[_[\]|/#→←¯]/g, " ")
    .replaceAll("@", " at ")
    .replace(/ (?=[,.!?;:'])/g, "")
    .replace(/(["'])\1+/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return /[.!?;:,'")}…]$/.test(words) ? words : `${words}.`;
}

/** The model wants to know the language, and `na` stands for an unknown one. */
const languageOf = (text: string) => (/[а-яё]/i.test(text) ? "ru" : /^[\x00-\x7f]*$/.test(text) ? "en" : "na");

function noise() {
  const radius = Math.sqrt(-2 * Math.log(1 - Math.random()));
  return radius * Math.cos(2 * Math.PI * Math.random());
}

const [config, indexes, style, duration, encoder, estimator, vocoder] = await Promise.all([
  readJson("tts.json"),
  readJson("unicode_indexer.json"),
  readJson(`${voice}.json`),
  ...["duration_predictor", "text_encoder", "vector_estimator", "vocoder"].map(load),
]);
const rate = config.ae.sample_rate;
const chunk = config.ae.base_chunk_size * config.ttl.chunk_compress_factor;
const depth = config.ttl.latent_dim * config.ttl.chunk_compress_factor;
const styleOf = ({ data, dims }: { data: number[][][]; dims: number[] }) => floats(data.flat(2), dims);
const style_ttl = styleOf(style.style_ttl);
const style_dp = styleOf(style.style_dp);
const first = (answer: Record<string, any>) => Object.values(answer)[0];

async function speak(piece: string) {
  const language = languageOf(piece);
  // A sign that the model does not know would get the index -1.
  const ids = [...`<${language}>${clean(piece)}</${language}>`].map((sign) => indexes[sign.codePointAt(0)!] ?? -1).filter((id) => id >= 0);
  const text_ids = new Tensor("int64", BigInt64Array.from(ids, BigInt), [1, ids.length]);
  const text_mask = ones(ids.length);
  const seconds = first(await duration.run({ text_ids, style_dp, text_mask })).data[0] / SPEED;
  const text_emb = first(await encoder.run({ text_ids, style_ttl, text_mask }));
  const length = Math.ceil((seconds * rate) / chunk);
  const latent_mask = ones(length);
  let latent = floats(Float32Array.from({ length: depth * length }, noise), [1, depth, length]);
  for (let step = 0; step < STEPS; step++) {
    const steps = { current_step: floats([step], [1]), total_step: floats([STEPS], [1]) };
    latent = first(await estimator.run({ noisy_latent: latent, text_emb, style_ttl, text_mask, latent_mask, ...steps }));
  }
  return first(await vocoder.run({ latent })).data.subarray(0, Math.round(seconds * rate)) as Float32Array;
}

const sounds: Float32Array[] = [];
for (const piece of split(given)) sounds.push(await speak(piece), new Float32Array(PAUSE_S * rate));
sounds.pop();
let peak = 1e-6;
for (const sound of sounds) for (const value of sound) peak = Math.max(peak, Math.abs(value));
const louder = (PEAK / peak) * 32767;
process.stdout.write(Buffer.concat(sounds.map((sound) => Buffer.from(Int16Array.from(sound, (value) => value * louder).buffer))));
