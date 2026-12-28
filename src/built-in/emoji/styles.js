module.exports = `
.pop.emoji-picker {padding:8px;overflow:hidden}
.emoji-box {display:grid;gap:8px}
.emoji-box .find-field>.ico {flex:none;width:16px;height:16px}
.emoji-tabs {display:flex;gap:4px}
.emoji-tabs button {height:28px;padding:0 12px;border:0;border-radius:6px;background:none;color:var(--ink-secondary);font:13.2px/18px 'Segoe UI',system-ui,sans-serif;cursor:pointer}
.emoji-tabs button:hover {background:var(--hover)}
.emoji-tabs button[aria-selected=true] {background:var(--sunken-fill);box-shadow:var(--sunken-edge);color:var(--text)}
:is(.emoji-tabs,.gif-columns) button:focus-visible {outline:2px solid var(--row-focus);outline-offset:-2px}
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
.gif-key {display:grid;gap:10px;padding:8px 4px;font-size:13px;line-height:18px}
.gif-key p {margin:0}
.gif-key [role=alert]:empty {display:none}
.gif-key label {display:grid;gap:4px}
.gif-key input {box-sizing:border-box;width:100%;height:33px;padding:0 8px;border:0;border-radius:6px;background:var(--sunken-fill);box-shadow:var(--sunken-edge);color:var(--text);font:inherit}
.gif-key input:focus {outline:2px solid var(--row-focus);outline-offset:-1px}
.gif-key>div {display:flex;align-items:center;justify-content:space-between;gap:12px}
.gif-key small {color:var(--muted);font-size:12px}
`;
