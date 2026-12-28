// The profiles in Settings → Workflow.
module.exports = `
.workflow>:not([hidden]):is(.workflow-list,form) {display:grid;gap:12px}
.workflow [hidden] {display:none}
.workflow p {overflow-wrap:anywhere}
.workflow .who>span {overflow:hidden;text-overflow:ellipsis}
.workflow :is(.runs,small) {font-size:13px;line-height:18px;color:var(--muted)}
.workflow h3 {margin:0;overflow-wrap:anywhere}
.workflow-choices {display:grid;gap:8px}
.workflow-choices [data-do=agent]>span:first-child {display:flex;align-items:center;gap:6px}
.workflow .settings-error:empty {display:none}
`;
