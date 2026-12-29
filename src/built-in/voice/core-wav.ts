import { readFile } from "node:fs/promises";

import { refusal } from "./core-types.ts";

export type Wav = { bytes: Buffer; seconds: number };

/** Circus records one channel with 16,000 numbers of 16 bits in a second, and the models take nothing else. */
export async function readWav(path: string): Promise<Wav> {
  const bytes = await readFile(path).catch((error) => {
    throw refusal(error.code === "ENOENT" ? "not_found" : "bad_recording", `cannot read ${path}: ${error.message}`);
  });
  const isWav = bytes.length > 44 && bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WAVE";
  if (!isWav || bytes.readUInt16LE(20) !== 1 || bytes.readUInt16LE(22) !== 1 || bytes.readUInt32LE(24) !== 16000 || bytes.readUInt16LE(34) !== 16) {
    const hint = "make one with `ffmpeg -i <file> -ac 1 -ar 16000 -c:a pcm_s16le <new.wav>`";
    throw refusal("bad_recording", `${path} is not a WAV file with one channel, 16 kHz and 16 bits`, hint);
  }
  return { bytes, seconds: bytes.length / 32000 };
}

/** Puts the header before sound with one channel and 16 bits. */
export function toWav(sound: Buffer, rate: number) {
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + sound.length, 4);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36);
  head.writeUInt32LE(sound.length, 40);
  return Buffer.concat([head, sound]);
}
