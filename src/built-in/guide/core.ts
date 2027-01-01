// The half of the extension that works without a window: `circus guide`, the user guide of the installed Circus for all agents.
import { readdir, readFile } from "node:fs/promises";

type Command = {
  description: string;
  run(args: any): Promise<{ text: string; json: unknown }>;
};
type Core = { addCommand(usage: string, command: Command): void };
type Page = { name: string; title: string; about: string; text: string };

const FIRST = "start";
const HOW_TO_ANSWER = `This is the user guide of the installed Circus. Use it to answer a question of your user about Circus:

- Read each page that can have the answer: \`circus guide <page>\`. You can name several pages.
- Answer in the language of your user, in a few sentences. Say what to press and what happens then. Keep the names of the buttons in English, because the window has them in English.
- If the pages do not have the answer, say so. Do not guess, and do not answer from memory.
- Do not send your user to these pages or commands: your user does not see them.`;

const folder = new URL("./pages/", import.meta.url);

/** The first lines of a page are its title and one sentence about it. The comment for the developers goes. */
function readPage(name: string, source: string): Page {
  const text = source.replace(/<!--[\s\S]*?-->\s*/g, "").trim();
  const [title, , about] = text.split("\n");
  return { name, title: title.replace(/^# /, ""), about, text };
}
async function readPages(): Promise<Page[]> {
  const files = (await readdir(folder)).filter((file) => file.endsWith(".md")).sort();
  const pages = await Promise.all(
    files.map(async (file) => readPage(file.slice(0, -3), await readFile(new URL(file, folder), "utf8"))),
  );
  return pages.sort((a, b) => Number(b.name === FIRST) - Number(a.name === FIRST));
}

export default function startGuide(core: Core) {
  core.addCommand("guide [pages...]", {
    description: "Read the user guide of Circus: how the user works with this window. Without a page it lists the pages.",
    async run({ pages: wanted = [] }) {
      const all = await readPages();
      if (!wanted.length) {
        const list = all.map(({ name, about }) => `- \`${name}\`: ${about}`).join("\n");
        return {
          text: `${HOW_TO_ANSWER}\n\n${list}`,
          json: { how: HOW_TO_ANSWER, pages: all.map(({ name, title, about }) => ({ name, title, about })) },
        };
      }
      const found = wanted.map((name: string) => {
        const page = all.find((page) => page.name === name);
        if (page) return page;
        const hint = `The pages are: ${all.map(({ name }) => name).join(", ")}`;
        throw Object.assign(new Error(`The guide has no page "${name}"`), { kind: "usage", hint });
      });
      return {
        text: found.map(({ text }: Page) => text).join("\n\n"),
        json: found.map(({ name, title, text }: Page) => ({ name, title, text })),
      };
    },
  });
}
