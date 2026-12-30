// The bar in the row of a plan and its steps.
module.exports = `
.plan-bar {width:64px;height:5px;border-radius:3px;overflow:hidden;background:var(--quiet-fill);box-shadow:var(--quiet-edge)}
.plan-bar i {display:block;height:100%;border-radius:3px;background:#22918b;transition:width .25s}
.field-row-end>small {font-variant-numeric:tabular-nums}
.plan-steps {list-style:none;margin:0;padding:0}
.plan-steps>li {display:grid;grid-template-columns:16px minmax(0,1fr);gap:8px;padding:3px 0}
.plan-state {display:grid;place-items:center;height:19px}
.plan-state svg {display:block;width:14px;height:14px}
.plan-steps>:is(.step-done,.step-off) {color:var(--ink-secondary)}
.plan-steps>.step-off .md {text-decoration:line-through}
.plan-steps>.step-now {font-weight:600}
.field-row-content>.md>:first-child,.plan-steps .md>:first-child {margin-top:0}
.field-row-content>.md>:last-child,.plan-steps .md>:last-child {margin-bottom:0}
.field-row-content .md {margin:0;padding:0;font-size:13.2px;line-height:19px;color:inherit}
@media (prefers-reduced-motion:no-preference) {
  .working .plan-steps>.step-now svg {animation:plan-now 1.4s ease-in-out infinite}
}
@media (prefers-reduced-motion:reduce) {.plan-bar i {transition:none}}
@keyframes plan-now {50% {opacity:.35}}
`;
