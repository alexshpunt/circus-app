// Settings → Web search.
module.exports = `
.web-search>:is(.search-services,form):not([hidden]) {display:grid;gap:12px}
.web-search [hidden] {display:none}
.web-search .facts {font-size:13px;line-height:18px;color:var(--muted)}
.web-search .facts a {color:var(--panel-accent);text-underline-offset:3px}
.web-search .credit-problem {color:var(--err)}
.web-search .settings-agents>li {gap:4px}
.web-search .settings-error:empty {display:none}
`;
