// Records the microphone as a WAV file. The models that hear take this format, and it needs no program on the machine
// of the agent.
const RATE = 16000;
// Speech from close by is at about -20 dB, and a quiet room at about -60 dB.
const QUIET_DB = -60,LOUD_DB = -10;
const HEADER_BYTES = 44;

/** How loud these samples sound, from 0 to 1. */
function loudness(samples) {
  const power = samples.reduce((sum,sample) => sum + sample * sample,0) / samples.length;
  return Math.max(0,Math.min(1,(10 * Math.log10(power) - QUIET_DB) / (LOUD_DB - QUIET_DB)));
}

/** samples: numbers from -1 to 1, for one channel. */
function toWav(samples, rate) {
  const view = new DataView(new ArrayBuffer(HEADER_BYTES + samples.length * 2));
  const write = (at, text) => [...text].forEach((character,i) => view.setUint8(at + i,character.charCodeAt(0)));
  write(0,'RIFF');
  view.setUint32(4,view.byteLength - 8,true);
  write(8,'WAVEfmt ');
  view.setUint32(16,16,true); // the bytes of this part
  view.setUint16(20,1,true); // plain numbers
  view.setUint16(22,1,true); // channels
  view.setUint32(24,rate,true);
  view.setUint32(28,rate * 2,true); // bytes in a second
  view.setUint16(32,2,true); // bytes in a sample
  view.setUint16(34,16,true); // bits in a sample
  write(36,'data');
  view.setUint32(40,samples.length * 2,true);
  samples.forEach((sample,i) => view.setInt16(HEADER_BYTES + i * 2,Math.max(-1,Math.min(1,sample)) * 32767,true));
  return new Blob([view],{type:'audio/wav'});
}

/** One recording from several of toWav(), as Blobs. Fails for a sound in another format. */
async function joinWav(files) {
  const parts = await Promise.all(files.map(file => file.arrayBuffer()));
  const [first] = parts,format = part => new Uint8Array(part.slice(20,36)).join();
  const isOwn = part => String.fromCharCode(...new Uint8Array(part.slice(36,40))) === 'data' && format(part) === format(first);
  if (!parts.every(isOwn)) throw new Error('The recordings have different formats.');
  const header = new DataView(first.slice(0,HEADER_BYTES)),sounds = parts.map(part => part.slice(HEADER_BYTES));
  const bytes = sounds.reduce((sum,{byteLength}) => sum + byteLength,0);
  header.setUint32(4,HEADER_BYTES - 8 + bytes,true);
  header.setUint32(40,bytes,true);
  return new Blob([header,...sounds],{type:'audio/wav'});
}

/** Fails without a microphone. Returns {level(), stop(), cancel()}. stop() gives the file. */
async function startRecorder() {
  const stream = await navigator.mediaDevices.getUserMedia({audio:{channelCount:1}});
  const context = new AudioContext(),analyser = context.createAnalyser(),now = new Float32Array(analyser.fftSize);
  context.createMediaStreamSource(stream).connect(analyser);
  const recorder = new MediaRecorder(stream),parts = [];
  recorder.ondataavailable = ({data}) => parts.push(data);
  const ended = new Promise(resolve => {recorder.onstop = resolve;});
  recorder.start();
  let closing;
  // Runs again when the user discards a recording that already ended, and the recorder ends itself without the microphone.
  function end() {
    if (recorder.state !== 'inactive') recorder.stop();
    for (const track of stream.getTracks()) track.stop();
    closing ??= context.close();
  }
  return {
    /** How loud it is now, from 0 to 1. */
    level() {
      analyser.getFloatTimeDomainData(now);
      return loudness(now);
    },
    async stop() {
      end();
      await ended;
      const recording = new Blob(parts);
      if (!recording.size) throw new Error('The microphone gave no sound.');
      // This context gives the sound at its own rate.
      const sound = await new OfflineAudioContext(1,1,RATE).decodeAudioData(await recording.arrayBuffer());
      return toWav(sound.getChannelData(0),RATE);
    },
    cancel:end
  };
}

module.exports = {startRecorder,toWav,joinWav,loudness,RATE};
