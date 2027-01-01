// The steps that an agent found in the history of the chats, by chat, and the links to a step in an answer. A press opens
// the chat at this step.
const LINK = /^#step-([^/]+)\/([^/]+)\/(.+)$/,GONE = {closed:'Closed',deleted:'Deleted'};
const FROM = {user:'You',agent:'Agent',circus:'Circus'};
/** id: <agent>/<session>/<ID of the step>. The last part can have more slashes. */
function placeIn(link) {
  const [,agent,session,id] = LINK.exec(link) ?? [];
  return agent && {agent,session,id};
}
function readLink(href) {
  try {return placeIn(decodeURIComponent(href))} catch {return placeIn(href)}
}

/** hits: [{id, chat, gone, from, title, quote, when}]. chat and gone tell of the chat as it was when the agent searched. */
function html(hits, {esc,section,counted}) {
  const chatOf = ({id}) => id.split('/',2).join('/');
  return [...Map.groupBy(hits,chatOf).values()].map(found => {
    const [{chat,gone}] = found,noun = found.every(({from}) => from === 'step') ? 'step' : 'result';
    const rows = found.map(({id,from,title,quote,when}) => {
      const name = title || FROM[from] || 'Step';
      return `<button class="action-row history-hit" data-step="${esc(id)}" data-name="${esc(chat)}" title="Open the chat at this place: ${esc(name)}"><span class="action-line">
      <strong>${esc(name)}</strong><span class="argument">${esc(quote)}</span><time>${esc(when)}</time></span></button>`;
    }).join('');
    return section(`${esc(chat)} <span>${[counted(found.length,noun),GONE[gone]].filter(Boolean).join(' · ')}</span>`,rows);
  }).join('');
}
/** show({agent, session, id, name}) opens the chat at the step. */
function watch(area, show) {
  area.addEventListener('click',event => {
    const hit = event.target.closest('.history-hit');
    const place = hit ? readLink('#step-'+hit.dataset.step) : readLink(event.target.closest('a[href]')?.getAttribute('href') ?? '');
    if (!place) return;
    event.preventDefault();
    event.stopPropagation();
    show({...place,name:hit?.dataset.name});
  },true);
}
// The rows are those of the other results. Only the press is new.
const css = `
#main .history-hit {display:block;width:100%;padding:0;border-radius:0;font:var(--font-body);text-align:left}
#main .history-hit:hover {background:var(--hover)}
#main .history-hit:focus-visible {outline:1px solid var(--focus,var(--accent));outline-offset:-2px}
`;
module.exports = {html,watch,css};
