// Settings → MCP servers.
module.exports = `
.mcp-list,.mcp-tools,.mcp-choices {display:grid;padding:0;list-style:none}
.mcp-list>li {display:grid;gap:8px;padding:4px 0}
.mcp-list>li+li {border-top:1px solid var(--divider)}
.mcp-row {display:flex;align-items:center;gap:8px;min-height:32px;min-width:0}
.mcp-row>input {flex:none;width:16px;height:16px;margin:0;accent-color:var(--chosen-ink);cursor:pointer}
.mcp-name {display:flex;align-items:center;gap:8px;min-width:0;height:32px;margin-right:auto;padding:0;border:0;background:none;color:inherit;font:inherit;font-weight:600;cursor:pointer}
.mcp-name>span:first-child {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.is-off .mcp-name {color:var(--ink-secondary)}
.mcp-state,.mcp-text {color:var(--muted)}
.mcp-state {white-space:nowrap}
.mcp-list .settings-error,.mcp-details {margin-left:24px}
.mcp-details {display:grid;gap:12px;padding-bottom:12px}
.mcp-tools .settings-switch {align-items:baseline;padding:4px 0;min-height:24px}
.mcp-tools .settings-switch input {align-self:start;margin-top:2px}
.mcp-add:not(:has(form)) {display:flex;flex-wrap:wrap;gap:8px}
.mcp-form {display:grid;gap:12px;padding:12px;border:1px solid var(--divider);border-radius:8px}
.mcp-found {display:grid;flex:1;min-width:0}
.mcp-found>span {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mcp-choices .settings-switch {min-height:44px}
.mcp-choices :disabled~* {opacity:.6}
.mcp-from {display:flex;gap:4px}
.mcp-from .ico {display:grid;width:16px;height:16px}
.mcp-from .harness {display:block;width:16px;height:16px;object-fit:contain}
`;
