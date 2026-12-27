// A sound from a file, as the player of sounds needs it. The browser plays the file itself. The wave needs its samples,
// and a low rate is enough for them: an hour takes about 115 MB for one channel.
const WAVE_RATE = 8000;

module.exports = async function openSound(blob) {
  const context = new OfflineAudioContext(1,1,WAVE_RATE);
  const decoded = await context.decodeAudioData(await blob.arrayBuffer());
  const channels = Array.from({length:decoded.numberOfChannels},(_,index) => decoded.getChannelData(index));
  const samples = () => channels.length === 1 ? channels[0] :
    channels[0].map((_,at) => channels.reduce((most,channel) => Math.abs(channel[at]) > Math.abs(most) ? channel[at] : most,0));
  return {length:decoded.duration,samples,file:() => blob};
};
