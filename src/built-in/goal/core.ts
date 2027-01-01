// `circus goal`: the agent proposes the goal of its session and tells how it went. Only the user confirms and clears it, in the
// chat. After the agent stops, it gets one check of an active goal.
import { randomUUID } from "node:crypto";
import state from "./state.js";

type Chat = { agent: string; session: string };
type Goal = { id: string; title: string; objective: string; kind: "finite" | "standing"; status: string; reason?: string };
type Rest = Chat & { byUser: boolean };
type Core = {
  addCommand(usage: string, command: { description: string; options?: Record<string, { description: string }>; run(args: any, context: unknown): Promise<{ text: string; json: unknown }> }): void;
  host(method: string, path: string, body?: unknown): Promise<any>;
  ownChat(context: unknown): Promise<Chat | null>;
  // Only a newer Circus Core has it.
  on?(event: "rest", hear: (rest: Rest) => Promise<{ from: string; text: string } | undefined>): void;
};

const refusal = (kind: string, message: string, hint?: string) => Object.assign(new Error(message), { kind, hint });

/** The text of the check that the agent gets after its stop. */
function checkOf(goal: Goal) {
  const steps = goal.kind === "standing"
    ? `Are you moving towards it?
- If yes, run \`circus goal on-track\` and write nothing else.
- If not, find what else useful you can do towards the goal now, and do it.
Don't answer this check with a question, a summary or a report: the next message is the user's.`
    : `- If it is fully reached, run \`circus goal finish\`.
- If it can't be reached without something only the user or others can provide, run \`circus goal block "<reason>"\`.
- If you are on track and the next step is the user's, such as an answer you already asked for, or a helper, a build or another result that reaches you by itself, run \`circus goal on-track\` and write nothing else.
- Otherwise continue working on it now.
Don't answer this check with only a progress report, summary or plan.`;
  return `Goal check. The session goal:
${state.block(goal)}
${steps}
If you ran \`circus agents done\` before this check, run it again before you end.`;
}

export default function addGoal(core: Core) {
  const path = (chat: Chat) => `/entries?${new URLSearchParams({ ...chat, type: state.TYPE })}`;
  const read = async (chat: Chat) => state.read((await core.host("GET", path(chat))).map(({ data }: any) => data));
  const add = (chat: Chat, data: object, context?: string) =>
    core.host("POST", "/entries", { ...chat, type: state.TYPE, data, ...(context !== undefined && { context }) });

  async function own(context: unknown) {
    const chat = await core.ownChat(context);
    if (!chat) throw refusal("not_found", "a goal belongs to a chat of Circus", "run it as the agent of that chat");
    return chat;
  }
  /** The active goal of the chat of the caller. */
  async function active(context: unknown) {
    const chat = await own(context);
    const { goal } = await read(chat);
    if (goal?.status !== "active") throw refusal("not_found", "no goal is active", "see `circus goal show`");
    return { chat, goal };
  }
  /** Ends a finite goal: it gets no more checks. */
  async function end(context: unknown, event: "finished" | "blocked", reason?: string) {
    const { chat, goal } = await active(context);
    if (goal.kind === "standing") throw refusal("invalid_params", "a standing goal does not end", "the user clears it, or you propose another one");
    await add(chat, { event, title: goal.title, ...(reason && { reason }) }, "");
    return goal;
  }

  core.addCommand("goal propose <title> <objective>", {
    description: "Propose the goal of your session to the user, who confirms or rejects it in the chat",
    options: { standing: { description: "An ongoing direction for the whole session, not a result that is reached" } },
    async run({ title, objective, standing }, context) {
      const proposal = { title: title.trim(), objective: objective.trim(), kind: standing ? "standing" : "finite" };
      if (!proposal.title || !proposal.objective) throw refusal("usage", "the title and the objective need words");
      const chat = await own(context);
      const { goal, pending } = await read(chat);
      const isSame = (other?: { title: string; objective: string; kind: string }) =>
        other && other.title === proposal.title && other.objective === proposal.objective && other.kind === proposal.kind;
      if (isSame(pending)) return { text: "This proposal waits for the user already. Go on with your work.", json: proposal };
      if (goal?.status === "active" && isSame(goal)) return { text: "This is the active goal already.", json: proposal };
      await add(chat, { event: "proposed", id: randomUUID().slice(0, 8), ...proposal });
      return { text: "Proposed. The user confirms or rejects it in the chat, so go on with your work.", json: proposal };
    },
  });
  core.addCommand("goal show", {
    description: "Print the goal of your session and the proposal that waits for the user",
    async run(_args, context) {
      const { goal, pending } = await read(await own(context));
      const lines = [
        goal ? `${goal.status} goal:\n${state.block(goal)}${goal.reason ? `\nblocked: ${goal.reason}` : ""}` : "No goal.",
        ...(pending ? [`Waits for the user:\n${state.block(pending)}`] : []),
      ];
      return { text: lines.join("\n"), json: { goal: goal ?? null, pending: pending ?? null } };
    },
  });
  core.addCommand("goal finish", {
    description: "Tell that your finite goal is fully reached",
    async run(_args, context) {
      const { title } = await end(context, "finished");
      return { text: `Finished: ${title}`, json: { title } };
    },
  });
  core.addCommand("goal block <reason>", {
    description: "Tell that your finite goal can't be reached without the user or others",
    async run({ reason }, context) {
      const { title } = await end(context, "blocked", reason);
      return { text: `Blocked: ${title}`, json: { title, reason } };
    },
  });
  core.addCommand("goal on-track", {
    description: "Answer a goal check: you move towards the goal and have nothing else to do now",
    async run(_args, context) {
      const chat = await own(context);
      if ((await read(chat)).last !== "check") throw refusal("invalid_params", "no goal check waits for an answer");
      await add(chat, { event: "on-track" });
      return { text: "Noted. End your turn without a message.", json: null };
    },
  });

  core.on?.("rest", async ({ agent, session, byUser }) => {
    const chat = { agent, session };
    const { goal, pending, armed } = await read(chat);
    // One check for each message of the user or press of Confirm, so a goal cannot keep an agent busy by itself.
    if (goal?.status !== "active" || pending || !(byUser || armed)) return;
    await add(chat, { event: "check" });
    return { from: "Goal", text: checkOf(goal) };
  });
}
