// An own server for speech with the interface of OpenAI. It gives silence and fixed words, so a check costs nothing.
const {createServer} = require('node:http');
const {once} = require('node:events');
const {json} = require('node:stream/consumers');
const {wav} = require('./wav.cjs');

const SECONDS = 4;

/** heard: the words in each recording. seconds: how long the sound of a text is, by the text, when it needs more than SECONDS.
 * Returns {address, asked, close}. asked: the texts to speak. */
async function startSpeech(heard = '', seconds = {}) {
  const asked = [];
  const server = createServer(async (request, response) => {
    if (request.method === 'GET') return response.setHeader('content-type','application/json').end('{"object":"list","data":[{"id":"tts"}]}');
    if (request.url.endsWith('/transcriptions')) {
      request.resume();
      await once(request,'end');
      return response.setHeader('content-type','application/json').end(JSON.stringify({text:heard}));
    }
    const {input} = await json(request);
    asked.push(input);
    response.setHeader('content-type','audio/wav').end(wav(seconds[input] ?? SECONDS));
  }).listen(0,'127.0.0.1');
  await once(server,'listening');
  return {address:`http://127.0.0.1:${server.address().port}/v1`,asked,close() {
    server.close();
    server.closeAllConnections();
  }};
}

module.exports = {startSpeech};
