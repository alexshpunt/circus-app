// How loud a sound is for a person, for the waves and the detector of speech.
// Speech from close by is at about -20 dB, and a quiet room at about -60 dB.
const QUIET_DB = -60,LOUD_DB = -10;

/** From 0 to 1. power: the mean of the squared samples. */
function loudnessOf(power) {
  return Math.max(0,Math.min(1,(10 * Math.log10(power) - QUIET_DB) / (LOUD_DB - QUIET_DB)));
}

/** How loud these samples sound, from 0 to 1. */
const loudness = samples => loudnessOf(samples.reduce((sum,sample) => sum + sample * sample,0) / samples.length);

module.exports = {loudness,loudnessOf};
