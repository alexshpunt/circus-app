// Tells how probable speech is in a sound: the model Silero VAD 6 for 16 kHz, without its library, which is ten times
// larger. The weights are in detector-weights.js: first the numbers of 32 bits, and then the matrices as one byte for
// each number, which is a part of the largest number of its row. The order is the order of the reads below.
const weights = require('speech/detector-weights');

const FRAME = 512; // 32 ms, the only size that the model takes
const CONTEXT = 64; // the end of the frame before, which the model gets again
const WINDOW = 256,HOP = 128,BINS = WINDOW / 2 + 1,COLUMNS = 4;
const CELLS = 128;
const FLOATS = 2433;
// Each layer: channels in, channels out, step in time.
const LAYERS = [[BINS,128,1],[128,64,2],[64,64,2],[64,128,1]];

let model = null;
function loadModel() {
  if (model) return model;
  const bytes = Uint8Array.from(atob(weights),character => character.charCodeAt(0));
  const floats = new Float32Array(bytes.buffer,0,FLOATS),small = new Int8Array(bytes.buffer,FLOATS * 4);
  let at = 0,smallAt = 0;
  const vector = length => floats.subarray(at,at += length);
  const matrix = (rows,columns) => {
    const scale = vector(rows),result = new Float32Array(rows * columns);
    for (let i = 0; i < result.length; i++) result[i] = small[smallAt++] * scale[Math.floor(i / columns)];
    return result;
  };
  const layers = LAYERS.map(([from,to,step]) => ({from,to,step,weight:matrix(to,from * 3),bias:vector(to)}));
  const input = matrix(CELLS * 4,CELLS),memory = matrix(CELLS * 4,CELLS),bias = vector(CELLS * 4);
  const output = vector(CELLS),[outputBias] = vector(1);
  // The waves of each frequency under a Hann window.
  const cos = new Float32Array(BINS * WINDOW),sin = new Float32Array(BINS * WINDOW);
  for (let bin = 0; bin < BINS; bin++) for (let i = 0; i < WINDOW; i++) {
    const angle = 2 * Math.PI * i / WINDOW,hann = .5 - .5 * Math.cos(angle);
    cos[bin * WINDOW + i] = Math.cos(bin * angle) * hann;
    sin[bin * WINDOW + i] = Math.sin(bin * angle) * hann;
  }
  return model = {layers,input,memory,bias,output,outputBias,cos,sin};
}

/** How loud each frequency is, in COLUMNS steps of time. */
function spectrum(sound,{cos,sin}) {
  const result = new Float32Array(BINS * COLUMNS);
  for (let bin = 0; bin < BINS; bin++) for (let column = 0; column < COLUMNS; column++) {
    let real = 0,imaginary = 0;
    for (let i = 0,row = bin * WINDOW,start = column * HOP; i < WINDOW; i++) {
      real += sound[start + i] * cos[row + i];
      imaginary += sound[start + i] * sin[row + i];
    }
    result[bin * COLUMNS + column] = Math.hypot(real,imaginary);
  }
  return result;
}

/** One layer looks at each moment together with the one before and the one after it. */
function convolve(values,columns,{from,to,step,weight,bias}) {
  const count = Math.ceil(columns / step),result = new Float32Array(to * count);
  for (let out = 0; out < to; out++) for (let column = 0; column < count; column++) {
    let sum = bias[out];
    for (let near = 0; near < 3; near++) {
      const moment = column * step + near - 1;
      if (moment < 0 || moment >= columns) continue;
      for (let i = 0,row = out * from * 3 + near; i < from; i++) sum += weight[row + i * 3] * values[i * columns + moment];
    }
    result[out * count + column] = Math.max(0,sum);
  }
  return result;
}

const sigmoid = value => 1 / (1 + Math.exp(-value));

/** Returns a function that takes the frames of one sound in their order, each with FRAME samples from -1 to 1. It gives
 * the probability of speech, from 0 to 1. */
function createDetector() {
  const loaded = loadModel(),{layers,input,memory,bias,output,outputBias} = loaded;
  const sound = new Float32Array(CONTEXT + FRAME + CONTEXT),gates = new Float32Array(CELLS * 4);
  const hidden = new Float32Array(CELLS),cells = new Float32Array(CELLS);
  return frame => {
    sound.copyWithin(0,FRAME,FRAME + CONTEXT);
    sound.set(frame,CONTEXT);
    const end = CONTEXT + FRAME;
    for (let i = 0; i < CONTEXT; i++) sound[end + i] = sound[end - 2 - i]; // the model wants a mirror at the end
    let values = spectrum(sound,loaded),columns = COLUMNS;
    for (const layer of layers) {
      values = convolve(values,columns,layer);
      columns = Math.ceil(columns / layer.step);
    }
    for (let gate = 0; gate < gates.length; gate++) {
      let sum = bias[gate];
      for (let i = 0,row = gate * CELLS; i < CELLS; i++) sum += input[row + i] * values[i] + memory[row + i] * hidden[i];
      gates[gate] = sum;
    }
    let result = outputBias;
    for (let i = 0; i < CELLS; i++) {
      cells[i] = sigmoid(gates[CELLS + i]) * cells[i] + sigmoid(gates[i]) * Math.tanh(gates[CELLS * 2 + i]);
      hidden[i] = sigmoid(gates[CELLS * 3 + i]) * Math.tanh(cells[i]);
      result += output[i] * Math.max(0,hidden[i]);
    }
    return sigmoid(result);
  };
}

module.exports = {createDetector,FRAME};
