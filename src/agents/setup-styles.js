// The rows of the agents with their log, the dialog of the first start and the hint of a chat without an agent.
module.exports = `
.agent-setup {display:flex;flex-direction:column;gap:12px;min-height:0}
.setup-core:empty {display:none}
.setup-core>div {display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 12px;color:var(--ink-secondary)}
.setup-core>.failed {flex-wrap:nowrap}
.setup-core .minibtn {flex:none}
.setup-core progress {width:100%;height:4px;accent-color:var(--chosen-ink)}
:is(.agent-setup,.setup-log) .failed {color:var(--err)}
.settings-agents.setup-rows {display:block;margin:0;padding:0;list-style:none}
.setup-rows.setup-rows>li {position:relative;display:block;padding:0}
.setup-rows.setup-rows>li+li {border-top:1px solid var(--divider)}
.setup-row {display:flex;align-items:center;gap:8px;height:48px}
.setup-row .minibtn {flex:none}
.setup-who {display:flex;flex:1;align-items:center;gap:10px;min-width:0;height:100%;margin:0;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:left}
button.setup-who {cursor:pointer}
button.setup-who:hover b {color:var(--chosen-ink)}
.setup-who:focus-visible {outline:2px solid var(--row-focus);outline-offset:-2px;border-radius:6px}
.setup-who>:is(svg,img) {flex:none;width:20px;height:20px}
.setup-name {display:grid;flex:1;min-width:0}
.setup-name b {display:flex;align-items:center;gap:6px;font-weight:600}
.setup-name small {overflow:hidden;color:var(--muted);font-size:13px;line-height:18px;text-overflow:ellipsis;white-space:nowrap;font-variant-numeric:tabular-nums}
.setup-rows .failed small {color:var(--err)}
.setup-rows .asks small {color:var(--text);font-weight:600}
.setup-done {display:flex;padding-inline:8px}
.setup-done>* {width:18px;height:18px}
.setup-progress {position:absolute;inset:-1px 0 auto;height:2px;background:repeating-linear-gradient(90deg,var(--chosen-ink) 0 30%,transparent 0 100%);background-size:200% 100%;animation:setup-progress 1.6s linear infinite}
@keyframes setup-progress {from {background-position:100% 0} to {background-position:-100% 0}}
.setup-body {display:grid;gap:6px;padding:0 0 12px 30px}
.setup-body>p {margin:0;color:var(--ink-secondary)}
.setup-body .login-card {margin:0}
.setup-command {position:relative}
.setup-command pre {margin:0;padding:8px 38px 8px 10px;border:0;border-radius:6px;background:var(--sunken-fill);box-shadow:var(--sunken-edge);font:var(--mono-size,11.5px)/19px var(--mono);white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}
.setup-command>.copy-block {position:absolute;top:4px;right:4px}
.setup-log {--log:176px;position:relative;flex:none;height:0;overflow:hidden;visibility:hidden;border-radius:6px;background:var(--sunken-fill);color:var(--ink-secondary);overscroll-behavior:contain;transition:height .2s ease-out,margin-top .2s ease-out}
.setup-log.open {height:var(--log);overflow:auto;visibility:visible;box-shadow:var(--sunken-edge)}
.setup-log:focus-visible {outline:2px solid var(--row-focus);outline-offset:0}
.setup-log section {padding-bottom:8px}
.setup-log h4 {position:sticky;top:0;z-index:1;margin:0;padding:6px 10px 3px;background:var(--bg) linear-gradient(var(--sunken-fill),var(--sunken-fill));color:var(--text);font-size:13px;line-height:18px;font-weight:600}
.setup-log pre {margin:0;padding:0 10px;border:0;background:none;box-shadow:none;font:var(--mono-size,11.5px)/19px var(--mono);white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}
.setup-log pre b {color:var(--text);font-weight:400}
:is(.setup-command,.setup-log) pre,.setup-question>span {font-variant-ligatures:none}
.setup-log>p {margin:0;padding:8px 10px}
/* The question and its field stay together at the end of the log, also when the user reads the output above. */
.setup-log section:has(.setup-question) {padding-bottom:0}
.setup-question {position:sticky;bottom:0;display:grid;gap:4px;padding:4px 10px 8px;background:var(--bg) linear-gradient(var(--sunken-fill),var(--sunken-fill));color:var(--text)}
.setup-question>span {font:var(--mono-size,11.5px)/19px var(--mono)}
.setup-question input {height:28px;margin:0;padding:0 8px;border:0;border-radius:6px;background:var(--bg);box-shadow:var(--sunken-edge);color:inherit;font:var(--mono-size,11.5px)/19px var(--mono);outline:none}
.setup-question input:focus {outline:2px solid var(--row-focus);outline-offset:-1px}
.setup-question small {color:var(--muted);font-size:13px;line-height:18px}
.setup-dialog.setup-dialog {box-sizing:border-box;width:100%;max-width:none;height:100%;max-height:none;margin:0;padding:12px;border:0;background:none;color:var(--text);font:13.2px/18.7px 'Segoe UI',system-ui,sans-serif;container-type:size;overflow:hidden}
.setup-dialog::backdrop {background:#3624091c}
.setup-dialog[open] {display:flex;flex-direction:column;align-items:center;justify-content:center}
/* The free space below is as high as the log and gives it its place, so the title and the rows stay. */
.setup-dialog>* {--log:clamp(88px,26cqh,176px)}
.setup-dialog .setup-log {--log:inherit}
.setup-rest {flex:0 9999 calc(var(--log) + 12px);pointer-events:none;transition:flex-basis .2s ease-out}
.logged>.setup-rest {flex-basis:0px}
.setup-dialog>.prompt {box-sizing:border-box;display:flex;flex:0 1 auto;flex-direction:column;width:100%;max-width:580px;min-height:0;padding:20px;overflow:auto;border-radius:9px;background:var(--bg);box-shadow:var(--shadow)}
.setup-dialog>.prompt>* {flex:none}
.setup-dialog>.prompt>p {color:var(--ink-secondary)}
.setup-dialog>.prompt>.agent-setup {flex:0 1 auto}
.setup-dialog .setup-core {flex:none}
.setup-dialog .setup-rows {flex:0 1 auto;min-height:56px;margin-inline:-20px;padding-inline:20px;overflow:auto}
.setup-dialog .setup-log:not(.open) {margin-top:-12px}
.setup-dialog .actions button:disabled {opacity:.45;cursor:default}
.setup-dialog.still :is(.setup-log,.setup-rest) {transition:none}
@container (max-height:460px) {
  .setup-dialog>.prompt {gap:8px;padding-block:14px}
  .setup-dialog .setup-log:not(.open) {margin-top:-8px}
  /* The log is only as high as a question of two lines with its field. */
  .setup-dialog .setup-log:has(.setup-question) h4 {position:static}
  .setup-dialog .setup-question small {display:none}
}
.settings-page .setup-log:not(.open) {display:none}
.setup-hint {display:grid;justify-items:center;gap:12px;width:100%;max-width:520px;margin-inline:auto;text-align:center}
.setup-hint[hidden],.without-agent.home :is(.compose-stack,.greet) {display:none}
.setup-hint b {font-size:18px;line-height:24px;font-weight:600}
.setup-hint p {margin:0;color:var(--ink-secondary)}
@media (prefers-reduced-motion:reduce) {.setup-progress {animation:none} .setup-log,.setup-rest {transition:none}}
`;
