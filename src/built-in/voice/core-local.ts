// Runs one model on one recording in a process of its own: a fault of the native code must not end the other
// extensions, and the memory of the model is free again after it. The model is mapped, so its load takes a moment.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const [engine, model, recording] = process.argv.slice(2);
// `require.resolve` cannot find a package that has only modules.
const { TranscribeModel } = await import(pathToFileURL(join(engine, "node_modules", "transcribe-cpp", "dist", "index.js")).href);

const bytes = await readFile(recording);
// Parts with facts about the recording can stand before the sound.
let at = 12;
while (bytes.toString("latin1", at, at + 4) !== "data") at += 8 + bytes.readUInt32LE(at + 4);
const sound = bytes.subarray(at + 8, at + 8 + bytes.readUInt32LE(at + 4));
const samples = Float32Array.from({ length: sound.length >> 1 }, (_, i) => sound.readInt16LE(i * 2) / 32768);

const loaded = await TranscribeModel.load(model);
const { text } = await loaded.transcribe(samples);
loaded.dispose();
process.stdout.write(JSON.stringify({ text }));
