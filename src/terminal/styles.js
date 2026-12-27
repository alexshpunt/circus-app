module.exports = `
.terminal {height:100%;overflow:auto;padding:10px 12px;cursor:text;scrollbar-width:thin;font:13px/19px var(--mono)}
.terminal[hidden] {display:none}
.terminal pre {margin:0;min-height:19px;font:inherit;white-space:pre-wrap;overflow-wrap:anywhere}
.terminal .t-dim {color:var(--ink-secondary)}
.terminal .t-ok {color:var(--ok)}
.terminal .t-err {color:var(--err)}
.terminal .t-mark,.terminal-prompt .t-branch {color:var(--kw)}
.terminal .t-path {color:var(--panel-accent)}
.terminal-prompt {display:flex;flex-wrap:wrap;gap:0 8px}
.terminal-prompt input {
  flex:1;min-width:120px;height:19px;padding:0;border:0;outline:0;background:none;color:inherit;font:inherit;caret-color:var(--panel-accent);
}
.terminal-prompt bdi {white-space:pre-wrap;overflow-wrap:anywhere;min-width:0}
`;
