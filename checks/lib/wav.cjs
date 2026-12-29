const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const RATE = 8000;
const HEARD = 16000; // the rate of a microphone in Circus
const HEADER = 44;

/** A quiet sound of this length. */
function wav(seconds) {
  const size = RATE*seconds,bytes = Buffer.alloc(44 + size,128);
  bytes.write('RIFF');bytes.writeUInt32LE(36 + size,4);bytes.write('WAVEfmt ',8);bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);
  bytes.writeUInt32LE(RATE,24);bytes.writeUInt32LE(RATE,28);bytes.writeUInt16LE(1,32);bytes.writeUInt16LE(8,34);bytes.write('data',36);bytes.writeUInt32LE(size,40);
  return bytes;
}

/** "Let me finish what I was saying" by a voice of a computer, 2.2 seconds as samples from -1 to 1. */
function phrase() {
  const bytes = readFileSync(join(__dirname,'../sounds/phrase.wav')),at = bytes.indexOf('data') + 8;
  return Float32Array.from({length:(bytes.length - at) >> 1},(_,i) => bytes.readInt16LE(at + i * 2) / 32768);
}
const silence = seconds => new Float32Array(Math.round(seconds * HEARD));
/** Air into the microphone: noise that swells and goes. */
function breath(seconds) {
  let seed = 42,smooth = 0;
  return silence(seconds).map((_,i,{length}) => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    smooth = .8 * smooth + .2 * (seed / 2 ** 31 - 1);
    return .36 * Math.sin(Math.PI * i / length) * smooth;
  });
}
function joined(parts) {
  const sound = new Float32Array(parts.reduce((sum,{length}) => sum + length,0));
  let at = 0;
  for (const part of parts) {
    sound.set(part,at);
    at += part.length;
  }
  return sound;
}
/** A file that Chromium plays as the microphone. */
function microphone(...parts) {
  const sound = joined(parts),bytes = Buffer.alloc(HEADER + sound.length * 2);
  bytes.write('RIFF');bytes.writeUInt32LE(bytes.length - 8,4);bytes.write('WAVEfmt ',8);bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);
  bytes.writeUInt32LE(HEARD,24);bytes.writeUInt32LE(HEARD * 2,28);bytes.writeUInt16LE(2,32);bytes.writeUInt16LE(16,34);bytes.write('data',36);bytes.writeUInt32LE(sound.length * 2,40);
  sound.forEach((sample,i) => bytes.writeInt16LE(Math.round(sample * 32767),HEADER + i * 2));
  return bytes;
}

module.exports = {wav,phrase,silence,breath,joined,microphone,HEARD};
