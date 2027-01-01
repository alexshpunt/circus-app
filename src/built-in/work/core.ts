// `circus work`: the agent tells in one place what its chat works on, and that it finished or waits. If it stops without a
// word, it gets one reminder. Circus does not judge the work: it only knows what the agent said and what runs.
import { readWork, TYPE } from "./record.ts";
import type { Entry } from "./record.ts";
import { remindOf } from "./reminder.ts";
import { findReason } from "./waits.ts";
import { refusal } from "./core-types.ts";
import type { Chat, Context, Core, Own, Rest, Task } from "./core-types.ts";

const nameOf = ({ number, title }: Task) => `${number}: ${title}`;
const contextOf = (goal?: string) => (goal ? `This chat works towards the goal that you set with \`circus work\`:\n${goal}` : "");

export default function addWork(core: Core) {
  const read = async (chat: Chat) => {
    const entries = await core.host("GET", `/entries?${new URLSearchParams({ ...chat, type: TYPE })}`);
    return readWork(entries.map(({ data }: { data: Entry }) => data));
  };
  const add = (chat: Chat, data: Entry, context?: string) =>
    core.host("POST", "/entries", { ...chat, type: TYPE, data, ...(context !== undefined && { context }) });

  /** The task of the chat itself. A helper also sees the one of its owner. */
  async function findOwn(terminal: string): Promise<{ task: Task | null; isHelper: boolean }> {
    const { task, is_helper }: Own = await core.host("POST", "/tasks/own", { terminal });
    return { task: task && (!is_helper || task.is_yours) ? task : null, isHelper: is_helper };
  }

  async function caller(context: Context) {
    const [chat, terminal] = [await core.ownChat(context), await core.ownAgent(context)];
    if (!chat || !terminal) throw refusal("not_found", "only the agent of a chat of Circus has work", "run it as this agent");
    return { chat, terminal, ...(await findOwn(terminal)) };
  }

  core.addCommand("work [title]", {
    description: "Tell what your chat works on. It takes effect at once, and what you leave out stays. Without arguments: show it",
    options: {
      goal: { value: "TEXT", description: "The result that the user wants, or none. Circus reminds you of it if you stop without a word" },
      task: { value: "NUMBER", description: "Take this task and show all of it. It gives the chat its name and its goal" },
    },
    async run({ title: words, goal: result, task: number }: { title?: string; goal?: string; task?: string }, context) {
      const own = await caller(context);
      let [title, goal, task] = [words?.trim(), result?.trim(), own.task];
      if (title === "" || goal === "") throw refusal("usage", "the title and the goal need words");
      if (title === undefined && goal === undefined && number === undefined) return show(await read(own.chat), task);
      if (goal !== undefined && (number !== undefined || task))
        throw refusal("invalid_params", "the task is the goal of this chat", "change the text of the task with `circus tasks edit`");

      if (number !== undefined) {
        if (task?.number.toLowerCase() !== number.trim().toLowerCase())
          task = (await core.host("POST", "/tasks/take", { number, terminal: own.terminal })) as Task;
        title ??= nameOf(task);
        goal = "none";
      }
      const wanted = goal === "none" ? "" : goal;
      const now = (await read(own.chat)).goal;
      const left = wanted ?? now;
      await add(own.chat, { event: "set", ...(title && { title }), ...(wanted !== undefined && { goal: wanted }) }, contextOf(left));
      // The agent takes a task to begin with it, so it reads all of it at once. Only a newer Circus Core can do that.
      const whole = number !== undefined && task ? await core.run?.(["tasks", "show", task.number], context) : undefined;
      const lines = [
        title && (await rename(own.terminal, title)),
        task && `You work on ${nameOf(task)}.${whole ? "" : " `circus tasks show` has all of it."}`,
        left && `Goal: ${left}`,
        left && goal === undefined && "This goal is from before. If it is over, take it away with `--goal none`.",
        whole && `\n${whole.text}`,
      ];
      const json = { title, goal: left || null, task: task?.number ?? null, ...(whole && { whole_task: whole.json }) };
      return { text: lines.filter(Boolean).join("\n") || "The chat has no goal now.", json };
    },
  });

  /** The work is told already, so a name that did not arrive is only a remark. */
  async function rename(terminal: string, title: string): Promise<string> {
    try {
      await core.host("POST", "/titles", { terminal, title });
      return `Name: ${title}`;
    } catch (error) {
      return `The name of the chat did not change: ${(error as Error).message}`;
    }
  }

  core.addCommand("work done", {
    description: "Tell your user that you finished. Your chat lights up when you stop, and its goal or task ends",
    options: { verification: { value: "TEXT", description: "How you checked the result. A task needs it, if it has none yet" } },
    async run({ verification }: { verification?: string }, context) {
      const { chat, terminal, task } = await caller(context);
      if (task && !(verification ?? task.verification)?.trim())
        throw refusal("invalid_params", `${task.number} needs to know how you checked it`, "add `--verification TEXT`");
      const { goal } = await read(chat);
      if (task) await core.host("POST", "/tasks/end", { as: "done", verification, terminal });
      await add(chat, { event: "done", ended: !!(goal || task), ...(verification && { verification }) }, "");
      await core.host("POST", "/chats/done", { terminal });
      const ended = task ? `Finished ${nameOf(task)}. ` : goal ? `Finished the goal: ${goal}\n` : "";
      return { text: `${ended}Your chat lights up as done when you stop.`, json: { goal: goal ?? null, task: task?.number ?? null } };
    },
  });

  core.addCommand("work wait <reason>", {
    description: "Tell that your work waits for the user or for something outside. It stays open, and no reminder comes",
    async run({ reason }: { reason: string }, context) {
      if (!reason.trim()) throw refusal("usage", "the reason needs words");
      await add((await caller(context)).chat, { event: "wait", reason: reason.trim() });
      return { text: "Noted. Your work stays open.", json: { reason: reason.trim() } };
    },
  });

  function show({ title, goal, last }: Awaited<ReturnType<typeof read>>, task: Task | null) {
    const lines = [
      title && `Name: ${title}`,
      task && `Task: ${nameOf(task)}`,
      goal && `Goal: ${goal}`,
      last?.event === "wait" && `Waits: ${last.reason}`,
    ];
    return { text: lines.filter(Boolean).join("\n") || "You did not tell yet what this chat works on.", json: { title: title ?? null, goal: goal ?? null, task: task?.number ?? null } };
  }

  // Only a newer Circus Core has it.
  core.on?.("rest", async ({ agent, session, byUser }: Rest) => {
    const chat = { agent, session };
    const work = await read(chat);
    // It waits for the rest of a sentence, or the user listens to it.
    if (work.isTalking) return;
    // One reminder for each message of the user, so it cannot keep an agent busy by itself. The end of a wait also counts.
    if (!byUser && work.last?.event !== "wait" && work.last?.event !== "rested") return;
    if (work.last?.event === "wait") return void (await add(chat, { event: "rested", programs: work.programs }));
    const reason = await findReason(core, chat, work, findOwn);
    if ("isSilent" in reason) return;
    if ("programs" in reason) return void (await add(chat, { event: "rested", programs: reason.programs }));
    await add(chat, { event: "asked" });
    return { from: "Work", text: remindOf(reason.task ? nameOf(reason.task) : work.goal, !!reason.task) };
  });
}
