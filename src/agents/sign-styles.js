// The state of an agent as a sign at the end of its row, and as a small dot on an icon without a row. The icon of the agent
// stands still. The ring of work is the only sign that turns. Each sign has a form of its own, so color is never alone.
const sign = drawing => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="#000" stroke-width="1.6" stroke-linecap="round">${drawing}</svg>`)}")`;
const plate = hole => `<mask id="m"><path fill="#fff" stroke="none" d="M0 0h16v16H0z"/><g stroke="#000" stroke-width="1.7" stroke-linejoin="round">${hole}</g></mask><circle cx="8" cy="8" r="7" fill="#000" stroke="none" mask="url(#m)"/>`;
const signs = {
  working:'<circle cx="8" cy="8" r="6.1" stroke-opacity=".25"/><path d="M8 1.9A6.1 6.1 0 0 1 14.1 8"/>',
  waiting:'<circle cx="8" cy="8" r="6.2" stroke-width="1.4" stroke-dasharray="1.9 1.995"/><path stroke-width="1.4" d="M8 5V8.2L10 9.4"/>',
  frozen:'<circle cx="8" cy="8" r="6.2" stroke-width="1.4"/><path stroke-width="1.7" d="M5.3 8h.01M8 8h.01M10.7 8h.01"/>',
  needs:plate('<path d="M6 6.3A2 2 0 1 1 8.9 8.1Q8 8.5 8 9.3M8 11.7v.01"/>'),
  failed:plate('<path d="M8 4.3V8.6M8 11.5v.01"/>'),
  done:plate('<path d="M5 8.3L7.2 10.4 11 6"/>')
};
// The grounds of Paper are almost white. The others are darker, so a sign needs a deeper color on them.
const inks = {working:'light-dark(#2f6fed,#6ea8fe)',waiting:'var(--muted)',frozen:'var(--muted)',needs:'light-dark(#d45f00,#ffb52e)',failed:'light-dark(#e5383b,#ff7b70)',done:'light-dark(#1b9448,#4ade80)'};
const deepInks = {working:'light-dark(#255bc9,#6ea8fe)',needs:'light-dark(#a84a00,#ffb52e)',failed:'light-dark(#c0262b,#ff7b70)',done:'light-dark(#13733a,#4ade80)'};
const words = {needs:'var(--call-ink)',failed:'var(--fault-ink)'};
const states = Object.keys(signs),any = ':is('+states.map(name => '.s-'+name)+')';
module.exports = `
:is([data-status=Signs],:host-context([data-status=Signs])) {
  & :is(.row,.dot,.chat-tab,.now) :is(.harness,.project-icon) {transform:none;animation:none}
  & :is(.row,.dot,.chat-tab):not(.asleep) :is(.harness,.project-icon) {filter:none}
  ${states.map(name => `& .s-${name} {--sign-ink:${inks[name]};--word-ink:${words[name] || 'var(--muted)'};--sign:${sign(signs[name])}}`).join('\n  ')}
  & :is(.row,.dot,.chat-tab)>.light.light.light {background:none;box-shadow:none;animation:none}
  & .row${any}>.light.light.light {
    position:relative;order:1;inset:auto;flex:none;width:16px;height:16px;margin:0 10px 0 auto;border-radius:0;
    background:var(--sign-ink);-webkit-mask:var(--sign) center/16px no-repeat;mask:var(--sign) center/16px no-repeat;
  }
  & .row:has(>.word,>.icon-button)>.light.light.light {margin-left:0}
  /* Work goes on after a redraw, so its ring turns in a steady row too. */
  & .row.s-working>.light.light.light {animation:sign-turn 1.1s linear infinite!important}
  & .row .word {font-weight:400}
  & .row${any} .word {color:var(--word-ink)}
  /* The fill of the chosen row is darker than the sidebar. */
  & .row.current${any} .word {color:color-mix(in oklab,var(--word-ink) 78%,var(--text))}
  & :is(.dot,.chat-tab)${any}>.light.light.light {
    inset:auto 1px 1px auto;z-index:2;width:8px;height:8px;border-radius:50%;
    background:var(--sign-ink);box-shadow:0 0 0 1.5px var(--dot-ground,var(--paper,var(--bg)));
  }
  & .chat-tab${any}>.light.light.light {inset:calc(var(--plate-top) + var(--plate-height)/2 + 3px) auto auto 20px}
  & :is(.dot,.chat-tab):is(.s-working,.s-waiting,.s-frozen)>.light.light.light {
    background:var(--dot-ground,var(--paper,var(--bg)));border:2px solid var(--sign-ink);
  }
  & :is(.dot,.chat-tab).s-working>.light.light.light {
    border-color:var(--sign-ink) color-mix(in srgb,var(--sign-ink) 30%,transparent) color-mix(in srgb,var(--sign-ink) 30%,transparent) var(--sign-ink);
    animation:sign-turn 1.1s linear infinite!important;
  }
  & .now:is(.s-working,.s-waiting,.s-frozen)::before {
    content:'';order:1;flex:none;width:14px;height:14px;background:var(--sign-ink);-webkit-mask:var(--sign) center/14px no-repeat;mask:var(--sign) center/14px no-repeat;
  }
  & .now .doing {flex:0 1 auto}
  & .now time {order:2}
  & .now.s-working::before {animation:sign-turn 1.1s linear infinite}
}
:is([data-status=Signs]:not([data-palette=Paper]),:host-context([data-status=Signs]:not([data-palette=Paper]))) {
  ${Object.keys(deepInks).map(name => `& .s-${name} {--sign-ink:${deepInks[name]}}`).join('\n  ')}
}
@keyframes sign-turn {to {rotate:360deg}}
@media (prefers-reduced-motion:reduce) {
  :is([data-status=Signs],:host-context([data-status=Signs])) :is(.row,.dot,.chat-tab).s-working>.light.light.light,
  :is([data-status=Signs],:host-context([data-status=Signs])) .now.s-working::before {animation:none!important}
}
`;
