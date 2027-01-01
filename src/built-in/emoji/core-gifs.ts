// `circus gifs`: a search at KLIPY and a download. The user has a key of their own, and Circus Core keeps it apart from all
// settings. The popup and the page in Settings of the window use the same commands, see gifs.js.
import { mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

import { refusal } from "./core-types.ts";
import type { Core } from "./core-types.ts";

const SIGNS: Record<string, string> = { "&": "&amp;", '"': "&quot;", "<": "&lt;", ">": "&gt;" };
const inAttribute = (text: string) => text.replace(/[&"<>]/g, (sign) => SIGNS[sign]);

const SERVICE = "klipy";
const ADDRESS = "https://api.klipy.com/api/v1/";
const PAGE = 24;
const PATIENCE_MS = 20_000;
/** A larger GIF takes long to send, and its frames are not better for an agent. */
const MOST_BYTES = 2 * 1024 * 1024;
const WHERE = "the user adds a free key in Circus: Settings → GIFs";

type Gif = { id: string; title: string; width: number; height: number; preview: string; url: string };

function toGif({ slug, title, file }: any): Gif {
  const small = file.sm ?? file.xs;
  const shown = small.webp ?? small.gif;
  const sizes = [file.md, file.sm, file.xs].map((size) => size?.gif);
  const gif = sizes.find((gif) => gif && gif.size <= MOST_BYTES) ?? small.gif;
  const { width, height, url: preview } = shown;
  return { id: slug, title: title || "GIF", width, height, preview, url: gif.url };
}

async function ask(key: string, path: string, facts: Record<string, string>) {
  const url = `${ADDRESS}${encodeURIComponent(key)}/gifs/${path}?${new URLSearchParams(facts)}`;
  const answer = await fetch(url, { signal: AbortSignal.timeout(PATIENCE_MS) }).catch(() => {
    throw refusal("no_network", "KLIPY does not answer. Is there a network?");
  });
  const { result, data, errors } = await answer.json().catch(() => ({}));
  if (result) {
    const gifs = data.data.filter(({ file }: any) => file?.sm || file?.xs).map(toGif) as Gif[];
    return { gifs, hasMore: Boolean(data.has_next) };
  }
  const reason = errors?.message?.[0];
  if (/api key/i.test(reason)) throw refusal("bad_key", "KLIPY does not know this key.");
  if (answer.status === 429) throw refusal("limit", "Too many searches in this hour. Try again later.");
  throw refusal("klipy_failed", reason || `KLIPY answered with the error ${answer.status}.`);
}

const search = (key: string, words: string, page: number) =>
  ask(key, words ? "search" : "trending", { page: String(page), per_page: String(PAGE), ...(words && { q: words }) });

export default function addGifs(core: Core) {
  async function keyOf() {
    const key = await core.keys.get(SERVICE);
    if (!key) throw refusal("no_key", "There is no key for KLIPY.", WHERE);
    return key;
  }

  async function find(words: string, page: number, full: boolean) {
    const { gifs, hasMore } = await search(await keyOf(), words, page);
    const items = full ? gifs : gifs.map(({ id, title }) => ({ id, title }));
    return { text: gifs.map(({ id, title }) => `${id}  ${title}`).join("\n") || "Nothing found.", json: { items, hasMore } };
  }

  core.addCommand("gifs search [words...]", {
    description: "Find GIFs at KLIPY by English words, or list the popular ones",
    options: {
      page: { value: "N", description: "The next GIFs for the same words, such as 2" },
      full: { description: "Also the sizes and addresses, for the window of Circus" },
    },
    async run({ words = [], page = "1", full = false }) {
      if (!/^[1-9]\d*$/.test(page)) throw refusal("invalid_params", `${page} is not the number of a page`);
      try {
        return await find(words.join(" ").trim(), Number(page), full);
      } catch (error: any) {
        // The window asks the user for a key in the place of the GIFs.
        if (!full || !["no_key", "bad_key"].includes(error.kind)) throw error;
        return { text: error.message, json: { needsKey: true, problem: error.kind === "bad_key" ? error.message : "" } };
      }
    },
  });
  core.addCommand("gifs save <id>", {
    description: "Download a GIF of the search and print the line that shows it in your answer",
    async run({ id }) {
      // The ID of a search ends with a mark of this search, and here KLIPY gives the GIF without it.
      const [gif] = (await ask(await keyOf(), "items", { slugs: id })).gifs;
      if (!gif) throw refusal("not_found", `KLIPY has no GIF ${id}`, 'see circus gifs search "<words>"');
      const answer = await fetch(gif.url, { signal: AbortSignal.timeout(PATIENCE_MS) }).catch(() => undefined);
      if (!answer?.ok) throw refusal("no_network", "This GIF did not load.");
      // The answer shows it from there, also after a year.
      const folder = join(homedir(), ".circus", "gifs");
      const path = join(folder, `${gif.id.replace(/[^\w-]/g, "_")}.gif`);
      await mkdir(folder, { recursive: true });
      await writeFile(path, Buffer.from(await answer.arrayBuffer()));
      // Without a frame, a GIF is a part of the answer and does not look like an attached file.
      const line = `<img src="${inAttribute(path)}" alt="${inAttribute(gif.title.replace(/\s+/g, " ").trim())}" frame="none">`;
      return { text: line, json: { line, path } };
    },
  });
  core.addCommand("gifs key", {
    description: "Show whether there is a key for KLIPY, and save or forget it",
    options: {
      set: { value: "KEY", description: "Try this key at KLIPY and save it" },
      move: { value: "KEY", description: "Save it without a try, if there is no key yet. For an earlier key of the window" },
      forget: { description: "Delete the key" },
    },
    async run({ set, move, forget }) {
      if (set) await search(set, "", 1);
      if (set) await core.keys.set(SERVICE, set);
      else if (move && !(await core.keys.get(SERVICE))) await core.keys.set(SERVICE, move);
      else if (forget) await core.keys.set(SERVICE);
      const hasKey = Boolean(await core.keys.get(SERVICE));
      return { text: hasKey ? "There is a key for KLIPY." : `There is no key for KLIPY: ${WHERE}.`, json: { hasKey } };
    },
  });
}
