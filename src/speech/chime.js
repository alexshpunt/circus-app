// The quiet sound of a conversation: a part of what the user said went to the agent. The user does not look at the chat then.
const NOTES = [{hertz:587,at:0},{hertz:880,at:.07}];
const LOUDNESS = .035,RISE = .008,FADE = .16; // seconds
let context;

module.exports = function chime() {
  context ??= new AudioContext();
  // The browser can stop it while nothing sounds.
  if (context.state === 'suspended') context.resume();
  for (const {hertz,at} of NOTES) {
    const tone = new OscillatorNode(context,{frequency:hertz}),volume = new GainNode(context,{gain:0});
    const start = context.currentTime + at,end = start + RISE + FADE;
    volume.gain.setValueAtTime(0,start);
    volume.gain.linearRampToValueAtTime(LOUDNESS,start + RISE);
    volume.gain.exponentialRampToValueAtTime(LOUDNESS / 100,end);
    tone.connect(volume).connect(context.destination);
    tone.start(start);
    tone.stop(end);
  }
};
