// The one button with an icon: in the headers, on the cards of the sidebar and in the bars of the panel.
// The raised plate is 26px, the icon box 16px, and the icon is in the center. A place sets only the room around
// the plate, with --plate-x and --plate-y, never the size of the plate or of the icon.

// Buttons that hold more than an icon have the same plate, but a width of their own. A button inside a field is flat, and so is the one that goes to a place, see goto-button.js.
const raised=':is(.icon-button:not(.goto-button),#updateButton,#menuBtn,#paneTitle:enabled,#giveBack,#restoreChat,.head-name,.review-bar button:not(.address-box *,.tab *,.breadcrumbs *))';

// The doubled class wins over the general button and icon rules of the containers.
exports.css=`
.icon-button.icon-button {
  box-sizing:border-box;flex:none;display:grid;place-items:center;
  width:var(--tool-slot,calc(26px + 2*var(--plate-x,2px)));height:var(--tool-slot,calc(26px + 2*var(--plate-y,3px)));min-height:0;
  padding:0;border:0;border-radius:var(--corner,6px);color:var(--text);cursor:pointer;
}
.icon-button.icon-button:is(:hover,:active) {background:none}
.icon-button.icon-button :is(.ico,svg) {display:block;width:16px;height:16px;color:inherit}
${raised} {position:relative;isolation:isolate}
${raised}::before {
  content:'';position:absolute;inset:var(--plate-y,3px) var(--plate-x,2px);z-index:-1;border-radius:var(--corner,6px);
  background:var(--raised-fill);box-shadow:var(--raised-edge);
}
/* File headers use a separate surface and its contrast colors. */
:is([data-style=Minimal],:host-context([data-style=Minimal])) .icon-button:not(.embed-head *,.goto-button) {
  --plate-x:2px;--plate-y:2px;
  --raised-fill:transparent;--raised-edge:none;--raised-hover:var(--action-hover);
  --sunken-fill:var(--chosen);--sunken-edge:none;
  &:not(:hover,:active,:focus-visible) {color:var(--tool-ink)}
  &:active {--sunken-fill:var(--action-down)}
}
${raised}:hover::before {background:var(--raised-hover)}
${raised}:is(:active,.open,[aria-expanded=true]:not(#sidebarToggle,#actToggle,#closePane),[aria-pressed=true])::before {
  background:var(--sunken-fill);box-shadow:var(--sunken-edge);
}
/* A tool keeps its full line. */
[data-style=Minimal] :is(.icon-button:not([role=tab]),.minibtn:not(.plan-task),.mainbtn) {--line-weight:1.35}
/* A name at the left end of a header. Its plate keeps the gap of the header to the edge. The name of the app stands
   in the same place without a plate. */
:is(.head-name.head-name,.circus-brand.circus-brand) {
  box-sizing:border-box;flex:none;display:flex;align-items:center;gap:8px;height:32px;min-height:0;margin:0 0 0 -8px;padding:var(--named-padding);
  border:0;background:none;color:var(--text);cursor:pointer;font:var(--font-title);white-space:nowrap;
}
.circus-brand.circus-brand {cursor:default}
.head-name.head-name:focus-visible {outline:none}
.head-name.head-name:focus-visible::before {outline:1px solid var(--focus,var(--accent))}
:is(.head-name.head-name,.circus-brand.circus-brand)>svg {width:16px;height:16px;color:inherit}
/* The ring goes around the plate and leaves half of the gap to the next button. */
.icon-button.icon-button:focus-visible {outline:none}
.icon-button.icon-button:focus-visible::before {outline:1px solid var(--focus,var(--accent))}
/* Without its relief the button still keeps its place. */
.icon-button.icon-button:disabled {cursor:default;opacity:1}
.icon-button.icon-button:disabled>* {opacity:.35}
.icon-button.icon-button:disabled::before {background:none;box-shadow:0 0 0 1px color-mix(in srgb,var(--ink-secondary) 7%,transparent)}
`;
