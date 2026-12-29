// The list of the messages that wait, above the message field. It is a card like the others there.
module.exports = `
#queued {
  margin-bottom:8px;max-height:min(216px,30vh);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;
  border-radius:8px;background:var(--card);font:13.2px/18.7px 'Segoe UI',system-ui,sans-serif;container-type:inline-size;
}
.queue-row {display:flex;flex-wrap:wrap;align-items:center;gap:0 8px;min-height:36px;padding:0 3px 0 12px}
.queue-row+.queue-row {border-top:1px solid var(--hairline)}
.queue-kind {flex:none;display:grid;place-items:center;height:36px}
.queue-kind svg {display:block;width:16px;height:16px}
.queue-text {
  flex:1;min-width:0;display:flex;align-items:center;gap:7px;min-height:32px;padding:0;border:0;border-radius:6px;
  background:none;color:var(--text);font:inherit;text-align:left;white-space:nowrap;cursor:pointer;
}
.queue-text:focus-visible {outline:2px solid var(--focus,var(--accent));outline-offset:-1px}
.queue-text>* {overflow:hidden;text-overflow:ellipsis}
.queue-ask {color:var(--muted)}
.queue-text>.queue-ask {flex:0 6 auto;min-width:min(38%,170px);max-width:max-content}
.queue-text>.queue-say {flex:0 1 auto;min-width:60px}
.queue-when {flex:none;color:var(--muted);font-size:12.5px}
.queue-tools {flex:none;display:flex}
.queue-row.open {align-items:flex-start}
.queue-row.open .queue-text {display:block;padding:8.6px 0;white-space:pre-wrap;overflow-wrap:anywhere}
.queue-row.open .queue-text>.queue-ask {display:block;max-width:none}
.queue-row.open :is(.queue-when,.queue-tools) {min-height:36px;align-items:center}
.queue-row.open .queue-when {display:flex}
.queue-whole {flex:1 0 100%;min-width:0;padding:0 6px 10px 24px;overflow-wrap:anywhere}
.queue-row.gone {justify-content:space-between;padding-right:5px;color:var(--muted)}
.queue-undo {min-height:26px;padding:0 11px;border:0;border-radius:6px;background:var(--raised-fill);box-shadow:var(--raised-edge);color:var(--text);font:inherit;cursor:pointer}
.queue-undo:hover {background:var(--raised-hover)}
.queue-undo:focus-visible {outline:2px solid var(--focus,var(--accent))}
.queue-edit {flex:1;min-width:0;display:grid;gap:7px;padding:8px 5px 8px 0}
.queue-edit small {flex:1 1 140px;color:var(--muted);font-size:12.5px;line-height:17px}
.queue-edit[inert] {opacity:.65}
.queue-row:has(>.queue-edit) {align-items:flex-start}
@container (max-width:560px) {
  .queue-row .queue-when,.queue-row:not(.open) .queue-text>.queue-ask {display:none}
}
`;
