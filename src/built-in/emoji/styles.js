module.exports = `
.pop.emoji-picker {padding:8px;overflow:hidden}
.emoji-box {display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
.emoji-box .find-field>.ico {flex:none;width:16px;height:16px}
.emoji-bar {margin:-8px -8px 0;padding-inline:6px;border-bottom:1px solid var(--sidebar-rule);--tab-under:var(--composer)}
.gif-columns button:focus-visible {outline:1px solid var(--row-focus);outline-offset:-2px}
.emoji-content>div {height:min(320px,calc(100vh - 220px));min-height:120px}
.gif-list,.emoji-scroll {overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--muted) 35%,transparent) transparent}
.emoji-list {--look-columns:9;display:grid;grid-template-rows:auto minmax(0,1fr);gap:6px}
.emoji-groups {display:flex;justify-content:space-between;--plate-x:1px}
/* A new favorite can add a row above the visible part. The list then keeps its place by itself. */
.emoji-scroll {overflow-anchor:none}
.emoji-hint {margin:2px 4px 6px;color:var(--muted)}
.emoji-list h3 {margin:6px 4px 2px;font:var(--font-body);font-weight:var(--strong,600);color:var(--muted)}
.emoji-list .look-choices {gap:0;height:calc(var(--rows)*35px);grid-auto-rows:35px}
.emoji-list .look-choices button {height:35px;border:0;color:var(--text);font:22px/35px 'Segoe UI Emoji','Noto Color Emoji',sans-serif}
.emoji-scroll>:not([data-name=Favorites]) [data-favorite] {position:relative}
.emoji-scroll>:not([data-name=Favorites]) [data-favorite]::after {
  content:'';position:absolute;top:2px;right:2px;width:10px;height:10px;background:#ef9a1d;
  clip-path:polygon(50% 0,64% 34%,100% 37%,72% 60%,81% 96%,50% 76%,19% 96%,28% 60%,0 37%,36% 34%);
}
[data-icons=Line] .emoji-scroll>:not([data-name=Favorites]) [data-favorite]::after {background:currentColor}
.emoji-note {display:flex;flex-direction:column;align-items:center;gap:8px;margin:24px 16px;text-align:center;color:var(--muted);overflow-wrap:anywhere}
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
.gif-key small {margin-right:auto;color:var(--muted)}
.gif-list .gif-key {padding:8px 4px}
.gif-list .gif-key input:focus-visible {outline:var(--field-outline);outline-offset:-1px}
/* The emoji and who put it, in one plate. It is as high as the buttons next to it. */
.reaction {
  box-sizing:border-box;display:flex;align-items:center;gap:4px;height:26.4px;min-height:0;margin-inline:4px;padding:0 4px;border:0;
  border-radius:99px;background:color-mix(in srgb,var(--ink-secondary) 12%,transparent);color:var(--text);
}
${require('./centered-sign').css}
/* The emoji and the mark have equal places, so each stands in the middle of its round end. */
.reaction .centered-sign {display:grid;justify-content:center;width:19px}
.reaction-who {display:grid;place-items:center;width:19px;height:19px;border-radius:50%;background:var(--composer)}
.reaction-who>* {display:block;width:13px;height:13px}
button.reaction {background:color-mix(in srgb,var(--panel-accent) 16%,transparent);cursor:pointer}
button.reaction:hover {background:color-mix(in srgb,var(--panel-accent) 26%,transparent)}
button.reaction:focus-visible {outline:1px solid var(--row-focus);outline-offset:1px;border-radius:99px}
`;
