// The state of the agent in the chat: the line of the current step, the question above the message
// field and the glow of the button of a hidden sidebar.
module.exports = `
.now {display:flex;align-items:center;gap:8px;min-height:27px;padding:2px 9px 2px 0;color:var(--muted);line-height:20px}
:is(.now,.pop-row,.settings-agent,.sender) .harness {flex:none;width:16px;height:16px;transform-origin:50% 100%}
:is(.now,.pop-row,.settings-agent,.sender) svg.harness {stroke:currentColor;fill:none;stroke-width:1.35;stroke-linecap:round;stroke-linejoin:round}
.now .doing {flex:1;min-width:0;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
/* A step is one line: a command can have thousands of characters, and the block below shows more of it. */
.now.s-working .doing {overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.now time {color:var(--muted);font-variant-numeric:tabular-nums}
.now.s-frozen .harness {transform:rotate(-10deg);filter:saturate(.4)}
/* The end of the text stays in view and the block never scrolls: the whole text is in the step later. */
.now-text {
  --inset:0px;display:flex;flex-direction:column;justify-content:flex-end;overflow:hidden;
  max-height:calc(6lh + var(--inset)*2);margin:2px 0 6px 24px;padding:var(--inset) 0;color:var(--muted);line-height:20px;
  white-space:pre-wrap;overflow-wrap:anywhere;animation:now-text 1ms steps(1,start) .3s backwards;
}
.now-thought {font-style:italic}
.now-code {
  --inset:6.6px;padding-inline:8.8px;border-radius:6.6px;background:var(--quiet-fill);
  font:var(--mono-size,11.5px)/18.7px var(--mono);
}
/* A step that ends at once must not move the chat. */
@keyframes now-text {from {max-height:0;margin-block:0;padding-block:0}}
/* The buttons of a reply come when it is finished. */
.agent-stack>.reply-wrap:has(+.now)>.acts {display:none}
.launch-line {padding-top:22px}
.ask {
  --call:#ffb52e;display:grid;gap:12px;margin-bottom:8px;padding:14px;border-radius:11px;box-shadow:var(--raised-edge);
  background:linear-gradient(color-mix(in srgb,var(--call) 13%,transparent) 0 0),var(--bg);
  font:13.2px/19px "Segoe UI",system-ui,sans-serif;animation:ring 1.1s ease-in-out 3;
}
.ask strong {font-weight:600}
.ask :is(strong,p) {margin:0;white-space:pre-line;overflow-wrap:anywhere}
.ask pre {
  margin:0;padding:8px 12px;max-height:120px;overflow:auto;border-radius:6px;background:var(--sunken-fill);box-shadow:var(--sunken-edge);
  font:13px/19px ui-monospace,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;
}
/* The own field of the card. The answer field of a question draws its edge itself. */
.ask>textarea {
  display:block;width:100%;min-height:96px;max-height:40vh;margin:0;padding:8px 12px;border:0;border-radius:6px;background:var(--sunken-fill);
  box-shadow:var(--sunken-edge);color:var(--text);font:inherit;resize:none;field-sizing:content;overflow-wrap:anywhere;outline:none;
}
.ask>textarea:focus-visible {outline:2px solid var(--focus,var(--accent));outline-offset:-1px}
.ask>textarea::placeholder {color:var(--muted)}
.ask-actions {display:flex;flex-wrap:wrap;gap:8px}
.ask-actions button {width:auto;height:32px;padding:0 14px;border-radius:6px;font:inherit}
.ask-actions .mainbtn {min-width:120px}
@keyframes ring {50% {box-shadow:var(--raised-edge),0 0 0 4px #ffb52e80}}
#titlebar #sidebarToggle[data-waits] {--waits:#ffce73;background-color:var(--waits);animation:call 1.1s ease-in-out 3}
/* The light of a call goes on until the user acts, at the pace of performers.js. */
#titlebar #sidebarToggle[data-waits=needs] {animation:call-on 3s ease-in-out infinite}
/* The color shows 2px around the plate, half of the gap to the name of the chat. The focus ring needs the whole box. */
#titlebar #sidebarToggle[data-waits]:not(:focus-visible) {clip-path:inset(1px 0 round 7px)}
#titlebar #sidebarToggle[data-waits=failed] {--waits:#efaaa2}
[data-theme=ink] #titlebar #sidebarToggle[data-waits] {--waits:#8a5c10}
[data-theme=ink] #titlebar #sidebarToggle[data-waits=failed] {--waits:#8c3830}
@keyframes call {50% {background-color:transparent}}
@keyframes call-on {23% {background-color:transparent} 47% {background-color:var(--waits)}}
.asleep #paneTitle {color:var(--muted)}
.asleep #paneTitle .harness {filter:grayscale(1);opacity:.5}
@media (prefers-reduced-motion:reduce) {
  .ask,#titlebar #sidebarToggle[data-waits] {animation:none!important}
}
`;
