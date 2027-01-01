// Settings → Web search.
module.exports = `
.web-search>.search-services,.web-search form:not([hidden]) {display:grid;gap:12px}
.web-search [hidden] {display:none}
.web-search .facts {color:var(--muted)}
.web-search .facts a {color:var(--panel-accent);text-underline-offset:3px}
.web-search .credit-problem {color:var(--err)}
.web-search li .facts {margin:0}
.web-search .settings-error:empty {display:none}
`;
