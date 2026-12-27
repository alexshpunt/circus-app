function toolCopyKind(name) {
  const tool = name?.toLowerCase();
  if (tool === "bash") return "command";
  if (["edit", "write", "replace"].includes(tool)) return "change";
  if (tool === "codemode") return "script";
  if (tool === "read") return "path";
  if (["search", "grep", "find"].includes(tool)) return "query";
  return "arguments";
}

function toolCopyFormats(name) {
  const labels = {
    command: ["Command", "Output"], path: ["Path", "Content"],
    change: ["Path", "Diff"], script: ["Script", "Result"],
    query: ["Query", "Results"], arguments: ["Arguments", "Result"],
  }[toolCopyKind(name)];
  return [{ id: "main", label: labels[0] }, { id: "output", label: labels[1] },
    { id: "markdown", label: `${labels[0]} and ${labels[1].toLowerCase()} (Markdown)` }];
}

function fenced(text) {
  let longest = 2;
  for (const match of text.matchAll(/`+/g)) longest = Math.max(longest, match[0].length);
  const fence = "`".repeat(longest + 1);
  return `${fence}text\n${text}${text.endsWith("\n") ? "" : "\n"}${fence}`;
}

/** A tool's menu formats are derived from the same complete payload. */
function formatToolCopy(parts, format) {
  if (format === "command") return parts.command;
  if (format === "main") return parts.main;
  if (format === "output") return parts.output;
  if (format !== "markdown") throw new Error("Unknown tool copy format.");
  return [fenced(parts.main), parts.output ? fenced(parts.output) : ""].filter(Boolean).join("\n\n");
}
