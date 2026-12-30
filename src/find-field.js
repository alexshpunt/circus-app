// The field of a search with its buttons: over the list of the chats and in a chat.
module.exports = `
/* The field is as tall as the row of a chat, and its buttons have the same gap to the edges as in a row. */
.find-field {display:flex;align-items:center;gap:4px;box-sizing:border-box;height:34px;padding:0 4px 0 8px;border-radius:6px;background:var(--sunken-fill);box-shadow:var(--sunken-edge);cursor:var(--cursor-text)}
.find-field:has(input:focus) {outline:2px solid var(--row-focus);outline-offset:-1px}
.find-field>svg {flex:none;width:16px;height:16px;pointer-events:none}
.find-field input[type=text] {flex:1;width:0;min-width:0;height:100%;margin:0;padding:0 0 1px 2px;border:0;border-radius:0;outline:none;background:none;box-shadow:none;color:var(--text);font:13.2px/18px 'Segoe UI',system-ui,sans-serif}
.find-field input::placeholder {color:var(--muted);opacity:1}
.find-field :is(kbd,.count) {flex:none;margin-right:4px;font:12px/16px 'Segoe UI',system-ui,sans-serif;color:var(--muted);white-space:nowrap;pointer-events:none}
.find-field .icon-button {--plate-x:0px;--plate-y:0px}
/* Flat inside the field. The usual plate comes with the pointer. */
.find-field:not(#_) .icon-button:not(:hover:enabled,:active:enabled,[aria-expanded=true])::before {background:none;box-shadow:none}
.find-note:not([hidden]) {display:flex;flex-wrap:wrap;gap:0 12px;margin-top:4px;font:12px/18px 'Segoe UI',system-ui,sans-serif;color:var(--muted)}
.find-note span {flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
:is(.find-note button,.again) {min-height:0;padding:0;border:0;background:none;cursor:pointer;font:inherit;color:var(--row-focus);text-decoration:underline;text-underline-offset:2px}
.find-settings:not([hidden]) {position:absolute;z-index:5;padding:6px;border-radius:10px;background:var(--composer);box-shadow:var(--raised-edge),0 8px 26px var(--lift),0 2px 6px var(--lift)}
.find-settings h2 {margin:4px 8px 2px;font:600 12px/18px 'Segoe UI',system-ui,sans-serif;color:var(--muted)}
.find-settings label {display:flex;flex-wrap:nowrap;align-items:flex-start;gap:8px;min-height:0;padding:5px 8px;border-radius:6px;font:13.2px/18px 'Segoe UI',system-ui,sans-serif;color:var(--text);cursor:pointer}
.find-settings label:is(:hover,:focus-within) {background:color-mix(in srgb,var(--text) 7%,transparent)}
.find-settings input {flex:none;width:14px;height:14px;margin:2px 0 0;accent-color:var(--row-focus)}
.find-settings small {display:block;font-size:12px;line-height:16px;color:var(--muted)}
`;
