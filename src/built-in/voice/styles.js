// Settings → Voice messages and Spoken messages, the voice in the settings of a chat, and the spoken messages in the answers.
module.exports = `
.voice>.voice-sources,.voice form:not([hidden]) {display:grid;gap:12px}
.voice [hidden] {display:none}
.voice h3+p {margin-top:-8px;color:var(--muted)}
.voice-card:not([hidden]) {padding:12px;border-radius:8px;background:var(--raised-fill);box-shadow:var(--raised-edge)}
.talk-rows:not([hidden]) {display:contents}
.voice :is(.facts,small,[data-note]) {color:var(--muted)}
.voice .facts a {color:var(--panel-accent);text-underline-offset:3px}
.voice .credit-problem {color:var(--err)}
.voice .who small {font-weight:400;font-variant-numeric:tabular-nums}
.voice .settings-what>small {font:var(--font-body)}
.voice .settings-error:empty {display:none}
.voice progress {display:block;width:100%;height:4px;margin-block:4px;border:0;border-radius:2px;overflow:hidden;appearance:none;background:var(--divider)}
.voice progress::-webkit-progress-bar {background:var(--divider)}
.voice progress::-webkit-progress-value {background:var(--chosen-ink)}
.chat-voice {display:grid;gap:10px}
.chat-field {display:grid;grid-template-columns:96px minmax(0,1fr);align-items:center;column-gap:8px}
.chat-voice [hidden] {display:none}
.chat-field>span {white-space:nowrap}
.chat-field .settings-pick {max-width:none}
.chat-field .own {font-weight:600}
.chat-field small {grid-column:2;margin-top:3px;color:var(--muted)}
.chat-voice small:empty {display:none}
.pop.choice.chat-voices {--groups:156px;--rows:272px;--foot:64px}
.pop.choice.chat-texts {--rows:166px;--foot:46px}
.spoken {padding:8px 0;max-width:420px}
.spoken audio {display:block;width:100%}
.spoken p {margin:8px 0 0;overflow-wrap:anywhere}
.spoken-problem {display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px}
.spoken-problem>span {color:var(--err)}
`;
