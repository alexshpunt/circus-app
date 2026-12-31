// The microphone and the sounds of a state. No state opens the real microphone, and none is heard.
const RATE = 16000,FRAME_MS = 32,SOFT = .25;

/** Some seconds of a quiet tone as a WAV file, in the format of the recorder. */
function tone(seconds = 1, hertz = 440) {
  const count = Math.round(RATE * seconds),bytes = new Uint8Array(44 + count * 2),view = new DataView(bytes.buffer);
  const write = (at, words) => bytes.set(new TextEncoder().encode(words),at);
  write(0,'RIFF');
  view.setUint32(4,bytes.length - 8,true);
  write(8,'WAVEfmt ');
  view.setUint32(16,16,true);
  view.setUint16(20,1,true);
  view.setUint16(22,1,true);
  view.setUint32(24,RATE,true);
  view.setUint32(28,RATE * 2,true);
  view.setUint16(32,2,true);
  view.setUint16(34,16,true);
  write(36,'data');
  view.setUint32(40,count * 2,true);
  for (let at = 0; at < count; at++) view.setInt16(44 + at * 2,6000 * Math.sin(at / RATE * hertz * 2 * Math.PI),true);
  return bytes;
}

/** A sound that the detector of speech takes for a voice: a deep buzz through the three resonances of a mouth, in syllables. */
function createVoice() {
  const mouth = [[620,80],[1300,100],[2500,140]].map(([hertz,width]) => {
    const fades = Math.exp(-Math.PI * width / RATE);
    return {turns:2 * fades * Math.cos(2 * Math.PI * hertz / RATE),fades:fades * fades,last:0,before:0};
  });
  let at = 0,phase = 0;
  return samples => {
    for (let n = 0; n < samples.length; n++,at++) {
      const seconds = at / RATE;
      phase += (125 + 18 * Math.sin(seconds * 5)) / RATE;
      let sum = 0;
      const pulse = phase >= 1 ? 1 : 0;
      phase %= 1;
      for (const [index,one] of mouth.entries()) {
        const now = pulse + one.turns * one.last - one.fades * one.before;
        [one.before,one.last] = [one.last,now];
        sum += now / (index + 1);
      }
      samples[n] = .07 * sum * Math.max(.05,Math.sin(seconds * 3.5 * Math.PI) ** 2);
    }
  };
}

/**
 * Gives this window a microphone. isSpeaking: the user speaks into it. fails: the name of the error of the browser. opens: false
 * for one that never opens. isEmpty: it records nothing. Returns {speak(isSpeaking), unplug()}.
 */
function giveMicrophone(view, {isSpeaking = true,fails,opens = true,isEmpty} = {}) {
  const fill = createVoice(),track = new view.EventTarget();
  track.stop = () => {};
  view.navigator.mediaDevices.getUserMedia = async () => {
    if (fails) throw new view.DOMException('Could not start audio source',fails);
    return opens ? {getTracks:() => [track]} : new Promise(() => {});
  };
  const sound = samples => {if (isSpeaking) fill(samples); else samples.fill(0)};
  view.AudioContext = class extends view.AudioContext {
    createMediaStreamSource() {return {connect() {}}}
    createAnalyser() {return {fftSize:2048,getFloatTimeDomainData:sound}}
    get audioWorklet() {return {addModule:async () => {}}}
  };
  view.AudioWorkletNode = class {
    port = {};
    constructor() {
      const timer = view.setInterval(() => {
        const data = new Float32Array(RATE * FRAME_MS / 1000);
        sound(data);
        this.port.onmessage?.({data});
      },FRAME_MS);
      track.stop = () => view.clearInterval(timer);
    }
  };
  view.MediaRecorder = class {
    state = 'inactive';
    start() {this.state = 'recording'}
    stop() {
      this.state = 'inactive';
      if (!isEmpty) this.ondataavailable({data:new view.Blob([tone(2)])});
      queueMicrotask(() => this.onstop());
    }
  };
  return {speak(isOn) {isSpeaking = isOn},unplug:() => track.dispatchEvent(new view.Event('ended'))};
}

/** The browser plays a sound without a press of the user only when nobody hears it. */
function silencePlayers(view) {
  const {play} = view.HTMLMediaElement.prototype;
  view.HTMLMediaElement.prototype.play = function () {
    this.muted = true;
    this.volume = SOFT;
    return play.call(this);
  };
}

module.exports = {tone,giveMicrophone,silencePlayers};
