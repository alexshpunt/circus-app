// The file of a recording. Run: node --test checks/voice-recorder.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load-modules.mjs';

const {toWav} = load('speech/recorder');

test('a recording is a WAV file with one channel of 16-bit samples',async () => {
  const file = toWav(new Float32Array([0,1,-1,2]),16000),view = new DataView(await file.arrayBuffer());
  const word = at => String.fromCharCode(...new Uint8Array(view.buffer,at,4));
  assert.equal(file.type,'audio/wav');
  assert.deepEqual([word(0),word(8),word(12),word(36)],['RIFF','WAVE','fmt ','data']);
  assert.deepEqual([view.getUint32(4,true),view.getUint32(40,true)],[view.byteLength - 8,8]);
  assert.deepEqual([view.getUint16(22,true),view.getUint32(24,true),view.getUint16(34,true)],[1,16000,16]);
  // A sample above the range stays at its edge.
  assert.deepEqual([44,46,48,50].map(at => view.getInt16(at,true)),[0,32767,-32767,32767]);
});
