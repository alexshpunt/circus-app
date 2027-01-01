// `circus clown move`: a clown makes a movement of its own in its chat. The command writes an entry into the history of the chat, and
// each window that shows the chat moves the figure, see index.js.
type Chat = { agent: string; session: string };
type Core = {
  addCommand(usage: string, command: { description: string; run(args: any, context: unknown): Promise<{ text: string; json: unknown }> }): void;
  host(method: string, path: string, body?: unknown): Promise<any>;
  ownChat(context: unknown): Promise<Chat | null>;
};

const MOVES = ["bow", "juggle", "glad"];

const refusal = (kind: string, message: string, hint: string) => Object.assign(new Error(message), { kind, hint });

export default function addClownMoves(core: Core) {
  core.addCommand("clown move <name>", {
    description: `Make a movement with your figure in the chat, if you are a clown: ${MOVES.join(", ")}`,
    async run({ name }: { name: string }, context) {
      if (!MOVES.includes(name)) throw refusal("usage", `there is no movement "${name}"`, `the movements are: ${MOVES.join(", ")}`);
      const chat = await core.ownChat(context);
      if (!chat) throw refusal("not_found", "only a clown in its chat has a figure", "run it as the agent of that chat");
      await core.host("POST", "/entries", { ...chat, type: "clown-move", data: { name, time: Date.now() } });
      return { text: `The figure does it now, if the user has this chat open: ${name}`, json: { name } };
    },
  });
}
