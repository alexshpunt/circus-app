// The sidebar in Terminal: a tree of lines, the row in use in reverse, and the states as letters.
const on = '[data-style=Terminal]';
module.exports = `
:host-context(${on}) {
  & *,& *::before {border-radius:0!important}
  & nav.nav, & nav {--row:24px;--hit:24px}
  & nav .row.current.current.current {box-shadow:none;background:var(--clear-accent);color:var(--bg);--muted:var(--bg);--line:var(--bg);--tool-ink:var(--bg);--local-tint:var(--bg);--word-ink:var(--bg);--sign-ink:var(--bg);--dot-ground:var(--clear-accent)}
  & nav .row.current.current.current :is(.word,.count,.name,.project-icon,.harness,.icon-button) {color:var(--bg)}
  & nav .row.current.current.current .primary *:not(.light) {color:var(--bg)}
  & nav .row.current .dot.dot.dot, & nav .row.current .dot.dot.dot *:not(.light) {background:none;color:var(--bg);opacity:1}
  & .dot>.light.light.light.light.light.light {animation:none!important;border:0;width:6px;height:6px;background:var(--sign-ink)}
  & .entry:has(>.row.current)>.crew .dot:not(:hover) :is(.harness,.project-icon) {color:var(--bg)!important}
  & .row.topic[style*=--local-tint]:not(.current) {background:none}
  & .row.current {text-shadow:none}
  & .row.current .name {font-weight:700}
  & .entry:has(>.row.current)>.crew {--dot-ground:var(--clear-accent)}
  & .entry:has(>.row.current)>.crew .light.light.light.light.light.light {box-shadow:none;outline:0}
  & .row.current .chevron.chevron {color:var(--bg)}
  & .row.current .primary::after {content:none}
  & .harness, & .project-icon {filter:none!important;opacity:1!important;transform:none!important}
  & .asleep :is(.harness,.project-icon) {color:var(--side-muted)}
  & .children {--guide:var(--rule)}
  & .children>.entry::after {content:'';position:absolute;left:calc(var(--axis) - var(--indent));top:calc(var(--row)/2);width:calc(var(--indent) - var(--glyph)/2 - 2px);border-top:1px solid var(--guide);pointer-events:none}
  & .children>.entry:has(>.row.current)::after {width:calc(var(--indent) - var(--glyph)/2 - 10px)}
  & .children>.entry:last-child::before {bottom:auto;height:calc(var(--row)/2)}
  & .row:is(.s-working,.s-waiting,.s-frozen,.s-needs,.s-failed,.s-done)>.light.light.light.light {
    display:grid;place-items:center;background:none;-webkit-mask:none;mask:none;animation:none!important;color:var(--sign-ink);font:var(--font-title);line-height:16px;
  }
  & .row.s-working>.light.light::before {content:'|';animation:console-spin .5s steps(1) infinite}
  & .row.s-waiting>.light.light::before {content:'~'}
  & .row.s-frozen>.light.light::before {content:'z'}
  & .row.s-done>.light.light::before {content:'✓'}
  & .row:is(.s-needs,.s-failed):not(.current)>.light.light.light.light {background:var(--sign-ink);color:var(--bg)}
  & .row.s-needs>.light.light::before {content:'?'}
  & .row.s-failed>.light.light::before {content:'!'}
}
@keyframes console-spin {0% {content:'|'} 25% {content:'/'} 50% {content:'-'} 75% {content:'\\\\'}}
@media (prefers-reduced-motion:reduce) {:host-context(${on}) .row.s-working>.light.light::before {animation:none}}
:host-context([data-screen=CRT]) {text-shadow:0 0 5px color-mix(in srgb,currentColor 55%,transparent)}
`;
