// The result of a call without what is only for the model: the headers of a harness, the anchors of a search, the colors.
const TERMINAL_CODES = /\x1b(?:\[[0-9;?]*[A-Za-z]|\][^\x07]*\x07)/g;
// Notes of an agent harness to the model. They are not a part of the result.
const HARNESS_NOTES = /<system-result\b[^>]*>[\s\S]*?<\/system-result>\n?/g;
const FENCE = /^```\w*\n([\s\S]*?)\n?```\s*$/;
const SCRIPT_HEADER = /^Script (?:completed|failed)\nWall time [\d.]+ seconds\nOutput:\n+/;
const NUMBERED = /^ *(\d+)\t/;
const ANCHORED = /^(\S.*?):(\d+):\d+-\d+ SEARCH#/,PLAIN = /^([^\s:][^:]*):(\d+):(.*)$/;
const SEARCH_HEADER = /^(?:Anchors: |SEARCH#)/;

const isPicture = block => block?.type === 'image' && !!block.data;
const withoutCodes = text => text.replace(TERMINAL_CODES,'');

function resultText({content,rawOutput}) {
  const text = content.filter(({type,content}) => type === 'content' && !isPicture(content)).map(({content}) => content.text ?? `[${content.type}]`).join('\n');
  const clean = typeof rawOutput === 'string' ? rawOutput : text.replace(FENCE,'$1');
  return withoutCodes(clean.replace(HARNESS_NOTES,'')).replace(SCRIPT_HEADER,'') || undefined;
}
/** The pictures of a result, as fields of an action or a step. */
function picturesIn({content}) {
  const pictures = content.map(({content}) => content).filter(isPicture);
  return pictures.length ? {pictures} : {};
}
/** The output of a command. The text of the result can have a header for the model. */
function commandOutput(call) {
  const own = call.rawOutput?.output;
  return typeof own === 'string' && (own || call.status !== 'failed') ? withoutCodes(own) || undefined : resultText(call);
}
/** The lines of a file that the agent read, as {text, line}. Nothing if the result is only about the file. */
function linesRead({rawOutput}, output = '') {
  const lines = output.replace(/\n$/,'').split('\n'),first = NUMBERED.exec(lines[0]);
  if (first && lines.every(line => !line || NUMBERED.test(line))) return {text:lines.map(line => line.replace(NUMBERED,'')).join('\n') + '\n',line:Number(first[1])};
  const {startLine,endLine} = rawOutput ?? {};
  if (!startLine || !(endLine >= startLine)) return {};
  return lines.length === endLine - startLine + 1 && lines.length > 1 ? {text:output,line:startLine} : {range:[startLine,endLine]};
}
/** The matches of a search by file, as {matches}. Nothing if a line is not a match: then the text shows as it is. */
function matchesRead(output, relative) {
  const files = new Map(),lines = (output ?? '').split('\n');
  for (let at = 0; at < lines.length; at++) {
    const line = lines[at],anchored = ANCHORED.exec(line),[,path,number,rest] = anchored ?? PLAIN.exec(line) ?? [];
    if (!line.trim() || SEARCH_HEADER.test(line)) continue;
    if (!path || path.includes('//')) return {};
    if (!files.has(path)) files.set(path,[]);
    files.get(path).push([Number(number),anchored ? (lines[++at] ?? '').trim().replace(/[⟦⟧]/g,'') : rest]);
  }
  return files.size ? {matches:[...files].map(([path,lines]) => ({path:relative(path),lines}))} : {};
}
/** Why a call failed. The reason stands first, because the row shows only the first line. */
function reasonOf(output) {
  const reason = /^\s*Reason: (.+)$/m.exec(output ?? '')?.[1] ?? /^.*\b\w*Error: .+$/m.exec(output ?? '')?.[0].trim();
  return reason && !output.startsWith(reason) ? reason + '\n\n' + output : output || 'Failed';
}
module.exports = {resultText,picturesIn,commandOutput,linesRead,matchesRead,reasonOf};
