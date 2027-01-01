// The words for an agent that stopped and did not tell how its work stands.

const WAIT = `- If you wait for the user or for something outside, run \`circus work wait "<reason>"\`.`;
const QUIET = "The user has your last answer already, so write no report, summary or plan.";

/** work: its goal or its task, or nothing if the agent never told it. */
export function remindOf(work: string | undefined, isTask: boolean): string {
  if (!work)
    return `You stopped, and Circus does not know what this chat works on. Choose one:
- If it was a question and you answered it, run \`circus work "<short name for the chat>"\` and \`circus work done\`.
- If you finished what the user asked for, do the same.
- If there is more to do, run \`circus work "<short name>" --goal "<the result that the user wants>"\` and go on with it now.
${WAIT}
${QUIET}`;
  return `You stopped, and this work is still open:
${work}
Choose one:
- If you finished it, run \`circus work done${isTask ? ' --verification "<how you checked it>"' : ""}\`.
- If you can go on, do it now.
${WAIT}
${QUIET}`;
}
