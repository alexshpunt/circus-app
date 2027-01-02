// A chat with helpers: folded it is one card with a second line or with a stack under it, open it is a container like a project.
// A folded project has the same second line.
module.exports = `
/* The name is only as wide as its text, so that the chevron stands next to it. A press anywhere else on the row still
   opens the chat: the ::before of the name covers the row, below its other buttons. */
.owns>.primary {flex:0 1 auto;padding-right:2px;position:static}
.lined>.group>.primary {position:static}
:is(.owns,.lined>.group)>.primary::before {content:'';position:absolute;inset:0}
:is(.owns,.lined>.group)>.primary>* {position:relative}
.owns>.word {position:relative;padding-right:8px;pointer-events:none}
.owns>.icon-button {margin-left:auto}
.fold {flex:none;position:relative;width:22px;align-self:stretch;min-height:0;border-radius:6px;display:grid;place-items:center;cursor:pointer}
.fold .chevron {margin:0}
.fold:focus-visible,.crew button:focus-visible {outline:1px solid var(--focus);outline-offset:-2px}
/* The card of an owner follows the card of a project: its row has no card of its own. */
.entry.owner>.row.topic {box-shadow:none}
.entry.owner>.row.topic:not(.current) {background-color:transparent}
nav .entry.owner>.row.topic:not(.current):hover {background:color-mix(in srgb,var(--surface) 60%,var(--hover))}
/* The gap is always there, so the card does not jump when its row gets a color. */
.entry.owner>.children {margin-top:var(--gap)}
/* The words of a call have the color of the helper, not of the row. */
.calls.s-needs {color:var(--call-ink);font-weight:var(--strong,600)}
.calls.s-failed {color:var(--fault-ink);font-weight:var(--strong,600)}
.row.current>.calls {color:inherit}

/* The second line. It is above the row, not in it, so the state of the row does not reach the icons. */
.lined>.row {min-height:calc(var(--row) + 22px);padding-bottom:22px}
.crew {position:absolute;left:28px;right:var(--step);bottom:3px;height:24px;display:flex;align-items:center;gap:8px;pointer-events:none}
.dots {flex:1;display:flex;align-items:center;gap:2px}
.crew button {flex:none;min-height:0;height:22px;border-radius:var(--radius);pointer-events:auto}
.dot {position:relative;width:22px;display:grid;place-items:center}
.crew button:hover:not(:disabled) {background:var(--raised-hover)}
.dot :is(.harness,.project-icon) {position:relative}
.dot.asleep .project-icon {filter:grayscale(1);opacity:.5}
/* A small light has to be stronger than the light of a whole row, and it needs no edge. */
.crew .dot .light {box-shadow:none}
.crew .dot.s-needs .light {background:color-mix(in srgb,var(--call) 45%,transparent)}
.crew .dot.s-failed .light {background:color-mix(in srgb,var(--fault) 28%,transparent)}
.dot.s-failed .harness {transform-origin:50% 50%;transform:rotate(100deg)}
.crew .dot.s-done .light {background:color-mix(in srgb,var(--fresh) 28%,transparent)}
.crew .dot.on {background:var(--select)}
.crew .dot.on:not(.s-needs,.s-failed) .light {background:none}
.rest {padding:0 4px;color:var(--muted);font-variant-numeric:tabular-nums}

/* The stack. The row covers the cards under it, so its own color must not let them through. */
.stacked {padding-bottom:calc(var(--edges)*6px)}
.stacked>.row {z-index:1}
:where(.stacked)>.row.topic:not(.current,.beside,:hover) {background-color:color-mix(in srgb,var(--sheet) 88%,var(--paper))}
.project .stacked>.row.topic:not(.current,.beside,:hover) {background-color:var(--card-face)}
.edge {
  position:absolute;left:calc(var(--depth)*7px);right:calc(var(--depth)*7px);bottom:calc((var(--edges) - var(--depth))*6px);
  height:20px;min-height:0;border-radius:var(--radius);overflow:hidden;background:color-mix(in srgb,var(--sheet) 70%,var(--paper));box-shadow:var(--raised-edge);
}
.edges .edge .light {box-shadow:none}
.edge.s-needs .light {background:color-mix(in srgb,var(--call) 55%,transparent)}
.edge.s-failed .light {background:color-mix(in srgb,var(--fault) 32%,transparent)}
.edge.s-done .light {background:color-mix(in srgb,var(--fresh) 32%,transparent)}
.count {position:relative;flex:none;margin-left:6px;color:var(--muted);font-variant-numeric:tabular-nums;pointer-events:none}
.current>.count {color:inherit}`;
