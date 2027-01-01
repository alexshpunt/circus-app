// The half of the extension that works without a window: reactions and GIFs as commands of `circus`, for all agents.
import addGifs from "./core-gifs.ts";
import addReactions from "./core-reactions.ts";
import type { Core } from "./core-types.ts";

export default function startEmoji(core: Core) {
  addReactions(core);
  addGifs(core);
}
