// Reads a Git patch into changed files. Each hunk keeps its own place in the file: the agent sends
// only the changed parts, so the lines between two hunks are unknown.
const HUNK = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;
const NOWHERE = '/dev/null';

const filePath = text => text.replace(/\t.*$/,'').replace(/^"(.*)"$/,'$1').replace(/^[ab]\//,'');

function readPatch(text) {
  const files = [];
  let file,part;
  for (const line of text.split('\n')) {
    const hunk = line.match(HUNK);
    if (line.startsWith('diff --git ')) {
      files.push(file = {parts:[]});
      part = undefined;
    } else if (hunk) {
      file.parts.push(part = {oldLine:Number(hunk[1]),line:Number(hunk[2]),before:'',after:''});
    } else if (part) readChange(part,line);
    else readHeader(file ??= startFile(files),line);
  }
  return files.map(finishFile);
}
// Some agents leave out the first line of a patch.
function startFile(files) {
  files.push({parts:[]});
  return files[0];
}
function readHeader(file, line) {
  if (line.startsWith('--- ')) file.old = filePath(line.slice(4));
  else if (line.startsWith('+++ ')) file.path = filePath(line.slice(4));
  else if (line.startsWith('rename from ')) file.old = line.slice(12);
  else if (line.startsWith('rename to ')) file.path = line.slice(10);
}
function readChange(part, line) {
  const text = line.slice(1) + '\n';
  if (line[0] === '-' || line[0] === ' ') part.before += text;
  if (line[0] === '+' || line[0] === ' ') part.after += text;
}
function finishFile({old,path,parts}) {
  const [created,deleted] = [old,path].map(name => name === NOWHERE);
  const joined = side => parts.map(part => part[side]).join('');
  return {
    path:deleted ? old : path,
    ...(deleted && {deleted}),
    ...(!created && !deleted && old && old !== path && {from:old}),
    // An empty text before the change means a new file, and a change can also add lines without any around.
    before:created ? '' : joined('before') || '\n',
    after:joined('after'),
    parts
  };
}
module.exports = {readPatch};
