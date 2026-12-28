module.exports = `
.pop.emoji-picker {padding:8px;overflow:hidden}
.emoji-box {display:grid;gap:8px}
.emoji-box .find-field>.ico {flex:none;width:16px;height:16px}
.emoji-bar {margin:-8px -8px 0;padding-inline:6px;border-bottom:1px solid var(--sidebar-rule);--tab-under:var(--composer)}
.gif-columns button:focus-visible {outline:2px solid var(--row-focus);outline-offset:-2px}
.emoji-content>div {height:min(320px,calc(100vh - 220px));min-height:120px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--muted) 35%,transparent) transparent}
.emoji-list {--look-columns:9}
.emoji-list section {content-visibility:auto;contain-intrinsic-height:auto 400px}
.emoji-list h3 {margin:6px 4px 2px;font:600 12px/18px 'Segoe UI',system-ui,sans-serif;color:var(--muted)}
.emoji-list .look-choices {gap:0}
.emoji-list .look-choices button {height:35px;border:0;color:var(--text);font:22px/35px 'Segoe UI Emoji','Noto Color Emoji',sans-serif}
.emoji-note {display:flex;flex-direction:column;align-items:center;gap:8px;margin:24px 16px;text-align:center;font-size:13px;line-height:18px;color:var(--muted);overflow-wrap:anywhere}
.gif-columns {display:flex;gap:6px}
.gif-column {flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
.gif-tile {display:block;width:100%;min-height:0;padding:0;border:0;border-radius:6px;overflow:hidden;background:var(--sunken-fill);cursor:pointer}
.gif-tile img {display:block;width:100%;height:100%;object-fit:cover}
.gif-tile:hover img {opacity:.85}
.gif-tile[aria-busy=true] {opacity:.5;cursor:progress}
.gif-key {display:grid;gap:12px}
.gif-key p {margin:0}
.gif-key a {color:var(--panel-accent);text-underline-offset:3px}
.gif-key [role=alert]:empty {display:none}
.gif-key .settings-error {color:var(--err)}
.gif-key .settings-actions {align-items:center}
.gif-key small {margin-right:auto;color:var(--muted);font-size:13px;line-height:18px}
.gif-list .gif-key {padding:8px 4px;font-size:13px;line-height:18px}
.gif-list .gif-key input:focus-visible {outline:2px solid var(--row-focus);outline-offset:-1px}
.message-footer:empty,.message-footer>span:empty {display:none}
.message-footer,.message-footer>span {display:flex;align-items:center}
.reaction {display:grid;place-items:center;width:26.4px;height:26.4px;min-height:0;padding:0;border:0;border-radius:6px;background:none;font:16px/1 'Segoe UI Emoji','Noto Color Emoji',sans-serif}
button.reaction {cursor:pointer}
button.reaction:hover {background:var(--hover)}
button.reaction:focus-visible {outline:2px solid var(--row-focus);outline-offset:-2px}
.acts:not(.left) .message-footer {order:-1}
`;
