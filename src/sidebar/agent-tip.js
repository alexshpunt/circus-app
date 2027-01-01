// What a chat shows under the pointer: its whole name, the last words of its agent and its state. The tooltip asks for it, see tooltip.js.
const tipLine = (kind, text) => Object.assign(document.createElement('div'),{className:kind,textContent:text});
function workedFor(item) {
  const {state:doing,since,quiet} = item.agent ?? {},now = windows.get(item)?.demo.clock.now();
  // The words about a silent agent have a time already.
  return doing === 'working' && !quiet && since !== undefined && now - since >= 60_000 ? minutes((now - since) / 1000) : '';
}
function tipWords(item) {
  const {waits,fault,said,question} = item.agent ?? {};
  if (asksInReply(item)) return question ?? said;
  return fault ?? (waits?.answers ? waits.text : said);
}
function tipState(item) {
  const mark = agentState(item),waits = item.agent?.waits,isPermission = mark === 'needs' && !!waits && !waits.answers;
  return isPermission || !['needs','failed'].includes(mark) ? aboutOf(item) : stateWord(mark);
}
/** source: the chat below this one that has the state, for an icon in a folded chat or project. */
function agentTip(item, source = item) {
  const card = document.createElement('div'),words = tipWords(source),mark = agentState(source);
  const state = [source !== item && source.name,tipState(source),workedFor(source)].filter(Boolean).join(' · ');
  card.className = 'agent-tip';
  card.append(tipLine('tip-name',item.name));
  if (words) card.append(tipLine('tip-words',words));
  if (state) card.append(tipLine('tip-state'+(mark ? ' s-'+mark : ''),state));
  return card;
}
// At the side of the list the card covers no other chat.
root.addEventListener('tooltip',({target,detail}) => {
  const place = target.closest('.dot,.row.topic > .primary')?.closest('[data-id]'),item = place && get(place.dataset.id);
  if (!item || isLauncher(item) || item.view) return;
  const source = place.dataset.moves ? get(place.dataset.moves) : item;
  // The words of one chat tell nothing about a project with work only in the background.
  if (item.type === 'group' && !agentState(source)) return;
  detail.content = agentTip(item,source);
  detail.beside = mount;
});
