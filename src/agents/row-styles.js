// The state of an agent on its card in the tree. Warm light calls the user, red tells of a failure and
// green is a new reply. A failure blinks three times and then stays lit. A call blinks until the user acts, in performers.js.
module.exports = `
:is(#tree,#sections) {--call:#ffb52e;--fault:#d9483b;--fresh:#4aa36c;--call-ink:#7d4603;--fault-ink:#a52f25}
:host-context([data-theme=ink]) :is(#tree,#sections) {--call-ink:#ffc55c;--fault-ink:#ff9a8c}
.light {position:absolute;inset:0;border-radius:inherit;pointer-events:none}
.row > .primary {position:relative}
.word {
  flex:none;margin-left:auto;font-size:12px;line-height:16px;font-weight:400;color:var(--muted);
  white-space:nowrap;font-variant-numeric:tabular-nums;
}
.row .primary:has(.word) {padding-right:8px}
.s-needs .word {color:var(--call-ink);font-weight:600}
.s-failed .word {color:var(--fault-ink);font-weight:600}
.current .word {color:inherit}
/* The word stands where the buttons of the card appear. */
@media (hover:hover) and (pointer:fine) {
  .row:has(.word):not(:hover,:has(:focus-visible)) .icon-button {display:none}
}
.row:has(.icon-button):is(:hover,:has(:focus-visible)) .word {display:none}
/* The button that ends what an extension does stays in sight, next to its word. */
:is(#tree,#sections) .row.does .icon-button[data-action=hush] {display:grid;opacity:1;pointer-events:auto;position:relative;inset:auto}
.s-needs:not(.current) .light {background:color-mix(in srgb,var(--call) 34%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--call) 60%,transparent)}
.s-failed:not(.current) .light {background:color-mix(in srgb,var(--fault) 15%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--fault) 32%,transparent)}
.s-done:not(.current) .light {background:color-mix(in srgb,var(--fresh) 16%,transparent)}
.s-failed .light {animation:pulse 1.1s ease-in-out 3}
.unread .name {font-weight:600!important;color:var(--ink)}
.asleep:not(.current) .primary {color:var(--muted)}
:is(.asleep .harness,.group.asleep .project-icon) {filter:grayscale(1);opacity:.5}
.topic .harness,.group .project-icon {transform-origin:50% 100%}
.s-frozen :is(.harness,.project-icon) {transform:rotate(-10deg);filter:saturate(.4)}
.s-failed .harness {transform-origin:50% 60%;transform:rotate(100deg) translateX(3px);filter:saturate(.5);animation:fall .6s ease-in}
.s-done :is(.harness,.project-icon) {transform-origin:50% 50%;animation:flip .8s ease-out}
@keyframes pulse {50% {opacity:.15}}
@keyframes fall {from {transform:none}}
@keyframes flip {from {transform:rotate(-360deg)} 50% {transform:rotate(-180deg) scale(1.1)}}
/* A redraw of the tree does not repeat the news. */
.steady :is(.light,.harness,.project-icon) {animation:none!important}
.confirm {
  position:absolute;z-index:4;width:max-content;max-width:min(320px,calc(100% - 16px));padding:14px;border-radius:10px;
  background:var(--base);box-shadow:0 0 0 1px var(--shade),0 8px 28px var(--shade);color:var(--fg);outline:none;
}
.confirm p {margin-bottom:6px;color:inherit;overflow-wrap:anywhere}
.confirm label {margin-bottom:6px}
.confirm:not(.piece) div {display:flex;flex-wrap:wrap;gap:8px}
.confirm:not(.piece) button {padding:0 14px;border-radius:var(--radius);background:var(--raised-fill);box-shadow:var(--raised-edge)}
.confirm:not(.piece) button:hover {background:var(--raised-hover)!important}
.confirm [data-yes] {flex:1 0 auto}
@media (prefers-reduced-motion:reduce) {
  .light,.harness,.project-icon {animation:none!important}
}
`;
