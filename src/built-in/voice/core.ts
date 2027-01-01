// The half of the extension that works without a window: the commands `circus voice`, for people, agents and the page of the
// settings. Who turns recordings into text, and how agents speak.
import addSpeech from "./core-speech.ts";
import addTranscripts from "./core-transcripts.ts";
import addTurns from "./core-turns.ts";
import type { Core } from "./core-types.ts";

export default function startVoice(core: Core) {
  addTranscripts(core);
  addSpeech(core);
  addTurns(core);
}
