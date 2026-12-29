// Puts the sounds of sentences behind each other.
import type { Sound } from "./core-voices.ts";
import { toWav } from "./core-wav.ts";

const HEAD = 10;

export function joinSounds(sounds: Sound[]): Sound | undefined {
  const [{ type }] = sounds;
  if (sounds.some((sound) => sound.type !== type)) return;
  if (sounds.length === 1) return sounds[0];
  if (type === "mp3") return { type, bytes: Buffer.concat(sounds.map(({ bytes }) => framesOf(bytes))) };
  const waves = sounds.map(({ bytes }) => waveOf(bytes));
  const rate = waves[0]?.rate;
  if (!rate || waves.some((wave) => wave?.rate !== rate)) return;
  return { type, bytes: toWav(Buffer.concat(waves.map((wave) => wave!.sound)), rate) };
}

/** Without the tags at the start and the frame that tells the length: it would be the length of the first sentence. */
function framesOf(bytes: Buffer) {
  let start = 0;
  if (bytes.toString("latin1", 0, 3) === "ID3") {
    start = HEAD + bytes.subarray(6, HEAD).reduce((length, part) => length * 128 + part, 0);
  }
  const first = bytes.subarray(start, start + 200);
  if (first.includes("Xing") || first.includes("Info")) {
    const next = bytes.indexOf(bytes.subarray(start, start + 2), start + 4);
    if (next > 0) start = next;
  }
  return bytes.subarray(start);
}

function waveOf(bytes: Buffer) {
  const data = bytes.indexOf("data", 12);
  if (data < 0 || bytes.readUInt16LE(22) !== 1 || bytes.readUInt16LE(34) !== 16) return;
  // A server that streams does not know the length.
  return { rate: bytes.readUInt32LE(24), sound: bytes.subarray(data + 8, data + 8 + bytes.readUInt32LE(data + 4)) };
}
