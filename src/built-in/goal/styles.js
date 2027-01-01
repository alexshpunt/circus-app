// The card of a goal is the card of a call, and its later lines are quiet. The line above the message field has a cross.
module.exports = `
.goal-card>.goal-fact {color:var(--ink-secondary)}
.goal-card>textarea {min-height:56px}
.goal-note {display:grid;gap:4px;padding:8px 0;color:var(--muted);overflow-wrap:anywhere;user-select:text}
.goal-note p {margin:0;white-space:pre-line}
.goal-line {position:relative;margin-bottom:8px}
.goal-line>.view-row {width:100%;background:linear-gradient(var(--raised-fill) 0 0) var(--bg)}
.goal-line>.view-row:hover {background:linear-gradient(var(--raised-hover) 0 0) var(--bg)}
.goal-line>.view-row:has(+.goal-clear) {padding-right:40px}
.goal-clear {position:absolute;top:50%;right:4px;display:flex;translate:0 -50%}
`;
