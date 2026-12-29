const RATE = 8000;

/** A quiet sound of this length. */
function wav(seconds) {
  const size = RATE*seconds,bytes = Buffer.alloc(44 + size,128);
  bytes.write('RIFF');bytes.writeUInt32LE(36 + size,4);bytes.write('WAVEfmt ',8);bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);
  bytes.writeUInt32LE(RATE,24);bytes.writeUInt32LE(RATE,28);bytes.writeUInt16LE(1,32);bytes.writeUInt16LE(8,34);bytes.write('data',36);bytes.writeUInt32LE(size,40);
  return bytes;
}

module.exports = {wav};
