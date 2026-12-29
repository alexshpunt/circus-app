// An own server for speech with the interface of OpenAI. It gives silence, so a check costs nothing.
const {createServer} = require('node:http');
const {once} = require('node:events');
const {json} = require('node:stream/consumers');
const {wav} = require('./wav.cjs');

const SECONDS = 4;

/** Returns {address, asked, close}. asked: the texts to speak. */
async function startSpeech() {
  const asked = [];
  const server = createServer(async (request, response) => {
    if (request.method === 'GET') return response.setHeader('content-type','application/json').end('{"object":"list","data":[{"id":"tts"}]}');
    asked.push((await json(request)).input);
    response.setHeader('content-type','audio/wav').end(wav(SECONDS));
  }).listen(0,'127.0.0.1');
  await once(server,'listening');
  return {address:`http://127.0.0.1:${server.address().port}/v1`,asked,close() {
    server.close();
    server.closeAllConnections();
  }};
}

module.exports = {startSpeech};
