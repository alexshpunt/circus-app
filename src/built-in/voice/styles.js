// Settings → Voice messages and Spoken messages, and the spoken messages in the answers.
module.exports = `
.voice>:is(.voice-sources,form):not([hidden]) {display:grid;gap:12px}
.voice [hidden] {display:none}
.voice h3+p {margin-top:-8px}
.voice :is(.facts,small,[data-note]) {font-size:13px;line-height:18px;color:var(--muted)}
.voice .who small {font-weight:400;font-variant-numeric:tabular-nums}
.voice .settings-agents>li {gap:4px}
.voice .settings-error:empty {display:none}
.voice progress {display:block;width:100%;height:4px;margin-block:4px;border:0;border-radius:2px;overflow:hidden;appearance:none;background:var(--divider)}
.voice progress::-webkit-progress-bar {background:var(--divider)}
.voice progress::-webkit-progress-value {background:var(--chosen-ink)}
.spoken {padding:8px 0;max-width:420px}
.spoken audio {display:block;width:100%}
.spoken p {margin:8px 0 0;overflow-wrap:anywhere}
.spoken-problem {display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px}
.spoken-problem>span {color:var(--err)}
`;
