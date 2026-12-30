// A dialog that asks for one thing: a title, its fields and the buttons. The last button does what the title says.
// The sidebar and the window of a chat both use it. A small card with the class card-form has the same buttons.
// In a card of settings, the class card-actions has the same buttons without a main one, because each acts on its own.
module.exports=`
dialog:has(>.prompt) {padding:20px;width:100%;max-width:min(420px,calc(100vw - 32px));border:0;border-radius:9px;background:var(--bg);color:var(--text);box-shadow:var(--shadow);font:13.2px/18.7px 'Segoe UI',system-ui,sans-serif;overflow-wrap:anywhere;overscroll-behavior:contain}
dialog:has(>.prompt)::backdrop {background:#3624091c}
.prompt {display:grid;gap:12px;margin:0}
.prompt h2 {margin:0;font-size:16px;line-height:22px;font-weight:600}
.prompt :is(p,ul) {margin:0}
.prompt ul {padding-left:18px}
.prompt input[type=text] {width:100%;height:32px;margin:0;padding:0 8px;border:0;border-radius:6px;background:var(--sunken-fill);box-shadow:var(--sunken-edge);color:inherit;font:inherit;outline:none}
:is(.prompt .actions,.card-form .actions,.card-actions) {display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.card-actions.card-actions {justify-content:start}
.card-actions.card-actions[hidden] {display:none}
.card-actions button {max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
:is(.prompt .actions,.card-form .actions,.card-actions) button {height:32px;margin:0;padding:0 12px;border:0;border-radius:6px;background:var(--raised-fill);box-shadow:var(--raised-edge);color:inherit;font:inherit;cursor:pointer}
:is(.prompt .actions,.card-form .actions,.card-actions) button:hover {background:var(--raised-hover)}
:is(.prompt .actions,.card-form .actions,.card-actions) button:active {background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
:is(.prompt,.card-form) .actions button:last-child {--fill:oklch(from var(--chat-accent,var(--chosen-ink)) .54 calc(c*.54/max(l,.54)) h);background:var(--fill);color:#fff}
:is(.prompt,.card-form) .actions button:last-child:hover {background:color-mix(in srgb,var(--fill) 92%,white)}
:is(.prompt,.card-form) .actions button:last-child:active {background:color-mix(in srgb,var(--fill) 90%,black)}
`;
