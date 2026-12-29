// The changed files of a call, as the steps show them: {kind, path, before, after, parts}. Agents tell a change in
// different ways: as a patch, as the text before and after, as rows for a terminal, or only in the arguments.
const {readPatch} = require('real/patch');

const AROUND = 3;
// An empty text before the change means a new file, see patch.js.
const UNKNOWN = '\n';
const isText = value => typeof value === 'string';
const joined = lines => lines.map(line => line + '\n').join('');
const linesOf = text => text === '' ? [] : text.replace(/\n$/,'').split('\n');

/** The changes that the agent told as a result. input: the arguments, for the old text that some results leave out. */
function editsIn(call, input) {
  const patched = call.content.filter(({type}) => type === 'diff').flatMap(fromPatch);
  if (patched.length) return patched;
  const {results,mutationRender} = call.rawOutput ?? {};
  const whole = [results ?? []].flat().filter(file => isText(file?.before) && isText(file.after)).map(fromTexts);
  if (whole.length) return whole;
  const created = new Set([results ?? []].flat().flatMap(result => result?.data?.files ?? []).filter(({action}) => action === 'created').map(({path}) => path));
  return [mutationRender ?? []].flat().filter(file => file?.model?.rows?.length).map(file => fromRows(file,input,created.has(file.path)));
}
/** The change that the agent asked for. It stands in for a result without the change, and below the error of a failed one. */
function editAskedIn(input) {
  const [before,after] = [
    [input.old_string ?? input.oldText,input.new_string ?? input.newText],
    [input.at,input.text],
    [undefined,input.content ?? input.text]
  ].find(([,after]) => isText(after)) ?? [];
  if (after === undefined) return {};
  // The place of a change can also be a list or an object.
  const old = isText(before) ? before : '';
  return {before:old || UNKNOWN,after,parts:[{before:old,after}]};
}

function fromPatch({changes = [],patch}) {
  const files = patch?.text ? readPatch(patch.text) : [];
  return files.length ? files.map(file => ({kind:'edit',...file})) : changes.map(({path}) => ({kind:'edit',path}));
}
// Both texts are the whole file. Only the changed part and some lines around it go into the page.
function fromTexts({path,before,after,created}) {
  if (created || !before) return {kind:'edit',path,before:'',after};
  const [old,now] = [before,after].map(linesOf);
  let start = 0,end = 0;
  while (start < Math.min(old.length,now.length) && old[start] === now[start]) start++;
  while (end < Math.min(old.length,now.length) - start && old.at(-1 - end) === now.at(-1 - end)) end++;
  start = Math.max(0,start - AROUND);
  end = Math.max(0,end - AROUND);
  const [was,is] = [old,now].map(lines => joined(lines.slice(start,lines.length - end)));
  return {kind:'edit',path,before:was || UNKNOWN,after:is,parts:[{before:was,after:is,oldLine:start + 1,line:start + 1}]};
}
// Rows for a terminal. A changed row has only its new text, so the old one comes from the arguments.
function fromRows({path,model:{rows}}, input, created) {
  const parts = [];
  let part;
  for (const row of rows) {
    if (row.kind === 'omitted') {
      part = undefined;
      continue;
    }
    if (!part) parts.push(part = {old:[],now:[],oldLine:row.beforeLine ?? row.afterLine,line:row.afterLine ?? row.beforeLine});
    const old = row.kind === 'modified' ? oldLineOf(row.text,input) : row.kind === 'added' ? undefined : row.text;
    if (old !== undefined) part.old.push(old);
    if (row.kind !== 'removed') part.now.push(row.text);
  }
  const told = parts.map(({old,now,oldLine,line}) => ({before:joined(old),after:joined(now),oldLine,line}));
  const side = name => told.map(part => part[name]).join('');
  return {kind:'edit',path,before:created ? '' : side('before') || UNKNOWN,after:side('after'),parts:told};
}
function oldLineOf(line, {at,text}) {
  if (!isText(at) || !text || !isText(text) || at.includes('\n')) return undefined;
  const place = line.indexOf(text);
  return place < 0 ? undefined : line.slice(0,place) + at + line.slice(place + text.length);
}
module.exports = {editsIn,editAskedIn};
