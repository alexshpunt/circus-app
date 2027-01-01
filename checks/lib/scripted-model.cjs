// A model with fixed answers for a real agent. It speaks the protocol of OpenAI on a local port, so it costs nothing.
const {createServer} = require('node:http');
const {once} = require('node:events');
const {json} = require('node:stream/consumers');

const REMINDER = '<circus from="Work">';
const textOf = content => typeof content === 'string' ? content : content.map(part => part.text ?? (part.image_url ? '[picture]' : '')).join('');

/**
 * Returns {address, answer, reminders, asked, known, systems, close}.
 * answer(prompt, ...parts): the answer to each message of the user with this text in it. A part is a text, or a promise
 * that holds the rest of the answer back. The part {run: [...parts of a command]} writes a call of the tool bash in these
 * parts, which can be promises too. After the command the model says "Done". The part {refuse: text} fails the request with
 * this text, and the agent does not try it again. An answer to an unknown message is "Unknown".
 * reminders: what `circus work` told the agent after a stop. They come after most answers and stand only here. Without an
 * answer of its own the model stays silent then.
 * asked: the messages of the user that the model got, the last one of each request. A picture is "[picture]".
 * known: all messages of the user and of the agent in each request.
 * systems: the system prompt of each request.
 */
async function startModel() {
  const answers = [],asked = [],known = [],systems = [],reminders = [];
  const server = createServer(async (request,response) => {
    const {messages} = await json(request),prompt = textOf(messages.findLast(({role}) => role === 'user').content);
    const isReminder = prompt.includes(REMINDER);
    (isReminder ? reminders : asked).push(prompt);
    systems.push(textOf(messages.find(({role}) => role === 'system' || role === 'developer')?.content ?? ''));
    const texts = messages.filter(({role,content}) => content && (role === 'user' || role === 'assistant')).map(({content}) => textOf(content));
    if (!isReminder) known.push(texts.filter(text => !text.includes(REMINDER)));
    const isAfterCall = messages.at(-1).role === 'tool';
    const [,parts] = isAfterCall ? [undefined,['Done']] : answers.find(([words]) => prompt.includes(words)) ?? [undefined,[isReminder ? '' : 'Unknown']];
    const {refuse} = parts.find(part => part?.refuse) ?? {};
    if (refuse) {
      response.writeHead(400,{'content-type':'application/json'});
      return response.end(JSON.stringify({error:{message:refuse,type:'invalid_request_error'}}));
    }
    const send = (delta, finish_reason = null) => response.write(`data: ${JSON.stringify({id:'answer',object:'chat.completion.chunk',created:0,model:'scripted',choices:[{index:0,delta,finish_reason}]})}\n\n`);
    response.writeHead(200,{'content-type':'text/event-stream'});
    send({role:'assistant',content:''});
    const run = parts.find(part => part?.run)?.run;
    for (const part of parts) {
      if (part?.run) {
        const call = (fields, first) => send({tool_calls:[{index:0,...first,function:fields}]});
        call({name:'bash',arguments:'{"command":"'},{id:'call-' + (asked.length + reminders.length),type:'function'});
        for (const words of part.run) call({arguments:JSON.stringify(await words).slice(1,-1)});
        call({arguments:'"}'});
        continue;
      }
      const content = await part;
      if (content) send({content});
    }
    send({},run ? 'tool_calls' : 'stop');
    response.end('data: [DONE]\n\n');
  }).listen(0,'127.0.0.1');
  await once(server,'listening');
  return {
    address:`http://127.0.0.1:${server.address().port}/v1`,
    answer:(prompt, ...parts) => answers.push([prompt,parts]),
    reminders,
    asked,
    known,
    systems,
    close() {
      server.close();
      server.closeAllConnections();
    }
  };
}

module.exports = {startModel};
