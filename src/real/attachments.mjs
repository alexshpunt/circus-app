// The terminals that the pages show now: passes the output from the agent host to a page, and its keys and sizes back.
// The frames are those of `POST /terminals/<id>/attach` of the host.
import { Refusal } from './core.mjs';

const DATA = 0,CREDIT = 1,CLOSE = 2,RESIZE = 3,FOCUS = 4,AUTOMATIC_INPUT = 6,SIZE_CONTROL = 7;
const HEAD_BYTES = 5;
/** A page can go without a word. A hidden one tells that it is there at least once a minute. */
const SILENCE_MS = 3 * 60_000;

function frame(kind, payload = Buffer.alloc(0)) {
  const head = Buffer.alloc(HEAD_BYTES);
  head.writeUInt8(kind);
  head.writeUInt32LE(payload.length,1);
  return Buffer.concat([head,payload]);
}
function sizeFrame({cols,rows}) {
  const size = Buffer.alloc(4);
  size.writeUInt16LE(cols);
  size.writeUInt16LE(rows,2);
  return frame(RESIZE,size);
}
function creditFrame(bytes) {
  const credit = Buffer.alloc(4);
  credit.writeUInt32LE(bytes);
  return frame(CREDIT,credit);
}
async function* framesOf(stream) {
  let waiting = Buffer.alloc(0);
  for await (const part of stream) {
    waiting = Buffer.concat([waiting,part]);
    while (waiting.length >= HEAD_BYTES) {
      const end = HEAD_BYTES + waiting.readUInt32LE(1);
      if (waiting.length < end) break;
      yield {kind:waiting[0],payload:waiting.subarray(HEAD_BYTES,end)};
      waiting = waiting.subarray(end);
    }
  }
}

/** exchange(path): opens a stream to the host that goes both ways. */
export function createAttachments(exchange) {
  // {id: {stream, silence}}. The page chooses the ID.
  const open = new Map();

  function hear(id) {
    const own = open.get(id);
    clearTimeout(own.silence);
    own.silence = setTimeout(() => leave(id),SILENCE_MS).unref();
  }
  function leave(id) {
    const own = open.get(id);
    if (!own) return;
    open.delete(id);
    clearTimeout(own.silence);
    own.stream?.destroy();
  }
  /** Returns how the terminal ended. Nothing if only the connection broke. */
  async function passOutput(stream, tell) {
    for await (const {kind,payload} of framesOf(stream)) {
      if (kind === DATA) tell({data:payload.toString('base64')});
      else if (kind === SIZE_CONTROL) tell({size:{cols:payload.readUInt16LE(),rows:payload.readUInt16LE(2)}});
      else if (kind === CLOSE) return payload.length ? JSON.parse(payload) : undefined;
    }
  }
  async function attach({id,terminal,cols,rows}, reply) {
    const tell = news => { if (open.has(id)) reply({op:'terminal',id,...news}); };
    open.set(id,{});
    hear(id);
    let end;
    try {
      const stream = await exchange(`/terminals/${encodeURIComponent(terminal)}/attach?cols=${cols}&rows=${rows}`);
      // The next round of the page tries again.
      stream.on('error',() => {});
      // The page left meanwhile.
      if (!open.has(id)) return stream.destroy();
      open.get(id).stream = stream;
      end = await passOutput(stream,tell);
    } catch (error) {
      if (error instanceof Refusal && error.status === 404) end = {reason:'gone'};
    }
    tell({end:end ?? {reason:'lost'}});
    leave(id);
  }
  const told = {
    type:({data,isAutomatic}) => frame(isAutomatic ? AUTOMATIC_INPUT : DATA,Buffer.from(data)),
    resize:sizeFrame,
    focus:({isFocused}) => frame(FOCUS,Buffer.of(isFocused ? 1 : 0)),
    consumed:({bytes}) => creditFrame(bytes),
    alive:() => undefined
  };
  return {
    /** Does what a page wants with a terminal that it shows. reply() answers the page. */
    async receive({does,...message}, reply) {
      const {id} = message;
      if (does === 'attach') return attach(message,reply);
      if (does === 'detach') return leave(id);
      // This program started again, or the page was silent for too long.
      if (!open.has(id)) return reply({op:'terminal',id,end:{reason:'lost'}});
      hear(id);
      const bytes = told[does](message);
      if (bytes) open.get(id).stream?.write(bytes);
    }
  };
}
