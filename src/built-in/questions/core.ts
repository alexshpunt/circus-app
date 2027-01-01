// The half of the extension that works without a window: an agent lists, searches and exports the resources of a chat, and
// closes its questions.
import { constants, openAsBlob } from "node:fs";
import { copyFile, mkdir, stat, writeFile } from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";
import circus from "./circus.cjs";
import lists from "./lists.js";
import addQuestions from "./core-questions.ts";
import createResources from "./core-resources.ts";
import type { Thing } from "./core-resources.ts";
import { refusal } from "./core-types.ts";
import type { Core } from "./core-types.ts";

const LISTED = 100;
const NAMES = lists.KINDS.map(({ kind }) => kind);
const isFile = (path: string) => stat(path).then((facts) => facts.isFile(), () => false);
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

export default function startResources(core: Core) {
  addQuestions(core);
  const read = createResources(core);

  async function choose({ words = [], kind = [], chat }: { words?: string[]; kind?: string[]; chat?: string }, context: any) {
    const unknown = kind.find((name) => !NAMES.includes(name));
    if (unknown) throw refusal("invalid_params", `there is no kind "${unknown}"`, `the kinds are ${NAMES.join(", ")}`);
    const { folder, things } = await read(chat, context);
    const kinds = lists.KINDS.filter((one) => !kind.length || kind.includes(one.kind));
    // Several words can come as one argument.
    const wanted = words.flatMap((part) => part.split(/\s+/)).filter(Boolean);
    const found = things.filter((thing) => kinds.some((one) => one.kind === thing.kind) && lists.fits(thing, wanted));
    return { folder, kinds, found, isAll: !kind.length && !wanted.length };
  }

  /** Writes a new file and its folders. Nothing that is there goes away. */
  async function save(path: string, write: () => Promise<unknown>) {
    await mkdir(dirname(path), { recursive: true });
    try {
      await write();
    } catch (error: any) {
      if (error.code !== "EEXIST") throw error;
      throw refusal("invalid_params", `${path} is there already`, "choose another path, or delete it first");
    }
  }
  const saveNew = (path: string, content: string | Buffer) => save(path, () => writeFile(path, content, { flag: "wx" }));

  const options = {
    kind: { value: "KIND", multiple: true, description: `Only this kind: ${NAMES.join(", ")}. Can come several times` },
    chat: { value: "ADDRESS", description: "The chat of another agent, such as t7, in place of your own" },
  };

  core.addCommand("resources ls [words...]", {
    description: "List or search the pictures, files, code quotes, links and questions with their answers in all of your chat, the newest first",
    options,
    async run(args, context) {
      const { folder, kinds, found } = await choose(args, context);
      const listed = found.slice(0, LISTED);
      const parts = lists.dataOf(kinds, listed);
      const items = parts.flatMap(({ kind, items }: any) =>
        items.map((item: Thing) => ({ kind, ...item, ...(item.path && { path: resolve(folder, item.path) }) })));
      const more = found.length - listed.length;
      const hint = more ? `${plural(more, "more thing")} not listed. Add words or --kind, or export all with circus resources export <path>` : undefined;
      const text = parts.length ? [lists.markdownOf(parts).trim(), hint].filter(Boolean).join("\n\n") : "Nothing found.";
      return { text, json: { items, ...(hint && { hint }) } };
    },
  });

  core.addCommand("resources export <path> [words...]", {
    description: "Save the resources of your chat: into an archive if the path ends with .zip, a folder if it ends with /, or only their list with .md or .json. Words choose some of them, as in circus resources ls",
    options,
    async run({ path: given, ...args }, context) {
      const target = resolve(context.folder, given);
      const isFolder = /[\\/]$/.test(given);
      const form = isFolder ? "/" : extname(target).toLowerCase();
      if (!["/", ".zip", ".md", ".json"].includes(form)) {
        throw refusal("invalid_params", `${given} has no form of an export`, "end it with .zip, / for a folder, .md or .json");
      }
      const { folder, kinds, found, isAll } = await choose(args, context);
      if (!found.length) throw refusal("not_found", "nothing found", "see circus resources ls");
      const parts = lists.dataOf(kinds, found);
      const markdown = lists.markdownOf(parts);
      const json = lists.jsonOf(parts, kinds.length > 1);
      if (form === ".md" || form === ".json") {
        await saveNew(target, form === ".md" ? markdown : json);
        return { text: `Saved a list of ${plural(found.length, "thing")}: ${target}`, json: { path: target, listed: found.length } };
      }

      const wanted = found.filter(({ kind }) => lists.HAS_FILES.includes(kind)) as { path: string }[];
      if (!wanted.length) throw refusal("invalid_params", "none of these resources is a file", "end the path with .md or .json for a list of them");
      const files = [];
      const missing = [];
      for (const { path } of wanted) {
        const source = resolve(folder, path);
        if (await isFile(source)) files.push({ name: lists.nameIn(path), source });
        else missing.push(source);
      }
      if (!files.length) throw refusal("not_found", "none of these files is on the disk", "for a list of what the chat has, end the path with .md or .json");
      const texts = isAll ? [{ name: "resources.md", content: markdown }, { name: "resources.json", content: json }] : [];
      if (isFolder) {
        for (const { name, source } of files) await save(join(target, name), () => copyFile(source, join(target, name), constants.COPYFILE_EXCL));
        for (const { name, content } of texts) await saveNew(join(target, name), content);
      } else {
        const contents = await Promise.all(files.map(async ({ name, source }) => ({ name, content: await openAsBlob(source) })));
        const archive = await circus.zip([...contents, ...texts]);
        await saveNew(target, Buffer.from(await archive.arrayBuffer()));
      }
      const lost = missing.length ? `\nNot on the disk any more: ${missing.join(", ")}` : "";
      return {
        text: `Saved ${plural(files.length, "file")}: ${target}${lost}`,
        json: { path: target, files: files.map(({ name }) => name), missing },
      };
    },
  });
}
