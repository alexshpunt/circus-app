// Settings → Voice messages.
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
`;
