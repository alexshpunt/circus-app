// Rows with a checkbox, a name and a smaller line below it, such as what a search looks for.
module.exports = `
:is(.find-settings,.check-rows) label {display:flex;flex-wrap:nowrap;align-items:flex-start;gap:8px;min-height:0;padding:5px 8px;border-radius:6px;font:13.2px/18px 'Segoe UI',system-ui,sans-serif;color:var(--text);cursor:pointer}
:is(.find-settings,.check-rows) label:is(:hover,:focus-within) {background:color-mix(in srgb,var(--text) 7%,transparent)}
:is(.find-settings,.check-rows) input {flex:none;width:14px;height:14px;margin:2px 0 0;accent-color:var(--row-focus)}
:is(.find-settings,.check-rows) small {display:block;font-size:12px;line-height:16px;color:var(--muted)}
`;
