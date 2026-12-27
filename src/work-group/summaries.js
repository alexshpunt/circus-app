// A small model writes one line about each finished block of work. The chat and History show the line as
// the heading. History also folds the block, so that it reads like a table of contents. The agent host
// writes the lines of a real chat. The sample sessions have theirs. Work without a line keeps "Worked for 36s".
function workSummary(turn,work){
  // A line about stopped work could say that it was finished.
  if(work.stopped||work.state!=='done'||!settingsSource.settings()?.summaries.enabled)return '';
  // The first step of the work keeps the line. The host can see more pauses in the work than the chat.
  if(real)return work.memberIds.map(id=>id.startsWith('t')?turn.thoughts[id.slice(1)]:turn.tools[id]).find(step=>step?.line)?.line??'';
  const sample=turn.recorded&&host.example?.find(({date,t})=>date===turn.date&&t===turn.t);
  // The sample line is about all steps. A steering message can end the replayed work earlier.
  if(sample&&work.last&&turn.tools.length<sample.tools.length)return '';
  // A session that was saved before the sample got its lines takes them from the sample.
  return (turn.summaries||sample?.summaries)?.[work.id.replace('work:','')]||'';
}
const workDuration=heading=>heading.replace(/^\D+/,'');
// The contents of the heading, the same in the chat and in History. Only the arrow leads to the other place.
function summaryHeading(text,duration,jump){
  // The chevron and the arrow must not wrap without the last word.
  const [,start,end]=/^(.*?)(\S+)$/s.exec(text.trim());
  return `<span class="work-summary">${esc(start)}<span>${esc(end)}${chevron()}<button class="work-jump" title="${jump}">${ICONS.goto}</button></span></span><time>${duration}</time>`;
}
// The lines came or went with the switch in the settings, so History folds and opens again as for new work.
function repaintSummaries(){
  for(const preference of workState.values())delete preference.unnamed;
  turns.forEach(renderTurn);
  followColumns();
}
