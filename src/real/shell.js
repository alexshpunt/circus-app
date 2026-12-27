// Codex runs each command as one quoted word of a shell call: /bin/bash -lc "…". The reader needs only
// the command.
const SHELL_CALL = /^(?:\S*\/)?(?:ba|z)?sh -l?c ([^]+)$/;
const QUOTED = /'([^']*)'|"((?:\\[^]|[^"\\])*)"|\\([^])|([^'"\\]+)/g;

const unescaped = text => text.replace(/\\(["\\$`])/g,'$1');

function unwrapCommand(command) {
  const [,word] = SHELL_CALL.exec(command) ?? [];
  if (!word) return command;
  return word.replace(QUOTED,(_, single, double, escaped, bare) => single ?? (double === undefined ? escaped ?? bare : unescaped(double)));
}
module.exports = {unwrapCommand};
