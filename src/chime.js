// Quiet sounds of a few notes. The page makes them itself, so they need no file.
const RISE = .008; // seconds
let context;

/** notes: [{hertz, at}], at: seconds from now. loudness: up to 1. fade: how long each note goes on, in seconds. */
module.exports = function chime({notes,loudness,fade}) {
  context ??= new AudioContext();
  // The browser can stop it while nothing sounds.
  if (context.state === 'suspended') context.resume();
  for (const {hertz,at} of notes) {
    const tone = new OscillatorNode(context,{frequency:hertz}),volume = new GainNode(context,{gain:0});
    const start = context.currentTime + at,end = start + RISE + fade;
    volume.gain.setValueAtTime(0,start);
    volume.gain.linearRampToValueAtTime(loudness,start + RISE);
    volume.gain.exponentialRampToValueAtTime(loudness / 100,end);
    tone.connect(volume).connect(context.destination);
    tone.start(start);
    tone.stop(end);
  }
};
