// A chat with helpers: folded it is one card with icons, open it is a container like a project.
module.exports = `
/* The name is only as wide as its text, so that the chevron stands next to it. A press anywhere else on the row still
   opens the chat: the ::before of the name covers the row, below its other buttons. */
.owns>.primary {flex:0 1 auto;padding-right:2px;position:static}
.owns>.primary::before {content:'';position:absolute;inset:0}
.owns>.primary>* {position:relative}
.owns>.word {position:relative;padding-right:8px;pointer-events:none}
.dots {pointer-events:none}
.dots button {pointer-events:auto}
.owns>.icon-button {margin-left:auto}
.fold {flex:none;position:relative;width:22px;align-self:stretch;min-height:0;border-radius:6px;display:grid;place-items:center;cursor:pointer}
.fold .chevron {margin:0}
.fold:focus-visible,.dot:focus-visible {outline:2px solid var(--focus);outline-offset:-2px}
/* The card of an owner follows the card of a project: its row has no card of its own. */
.entry.owner>.row.topic {box-shadow:none}
.entry.owner>.row.topic:not(.current) {background-color:transparent}
nav .entry.owner>.row.topic:not(.current):hover {background:color-mix(in srgb,var(--surface) 60%,var(--hover))}
/* The gap is always there, so the card does not jump when its row gets a color. */
.entry.owner>.children {margin-top:var(--gap)}
/* The icons are above the row, not in it, so the state of the owner does not reach them. */
.entry.folded {position:relative}
.dots {position:absolute;right:4px;top:calc((var(--row) - 26px)/2);display:flex;gap:4px}
.dot,.last {width:26px;height:26px;min-height:0;border-radius:6px;display:grid;place-items:center}
.dot {position:relative;background:var(--raised-fill);box-shadow:var(--raised-edge)}
.dot:hover {background:var(--raised-hover)}
.dot .harness {position:relative}
/* A small light has to be stronger than the light of a whole row, and it needs no edge. */
.dots .dot .light {box-shadow:none}
.dots .dot.s-needs .light {background:color-mix(in srgb,var(--call) 45%,transparent)}
.dots .dot.s-failed .light {background:color-mix(in srgb,var(--fault) 28%,transparent)}
.dot.s-failed .harness {transform-origin:50% 50%;transform:rotate(100deg)}
.dots .dot.s-done .light {background:color-mix(in srgb,var(--fresh) 28%,transparent)}
.dot.on {box-shadow:var(--sunken-edge);background:var(--select)}
.dots .dot.on .light {background:none}
.last {font-size:12px;color:var(--muted)}
.last .icon-button {--plate-x:0px;--plate-y:0px;display:none}
.folded:is(:hover,:has(.last :focus-visible)) .last:has(.icon-button) {.number {display:none} .icon-button {display:grid}}`;
