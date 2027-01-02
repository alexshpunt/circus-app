// The two buttons below the message field of a phone, and their sheets, see agent-sheet.js and place-sheet.js.
module.exports = `
/* The plates of the computer stay as the ones who know the values. */
.phone .options>:is(.place,#agent,#modelChip,#levelChip) {display:none!important}
.phone .phone-choice {flex:0 1 auto!important;min-width:0!important;justify-content:flex-start;margin:0!important;border-radius:7px!important}
.phone .phone-choice .name {flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.phone .phone-choice .more {flex:0 1000 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted)}
.phone .phone-choice:not(.launcher) .more {flex-shrink:0}
.phone .phone-choice :is(.harness,.harness svg) {flex:none;width:14px;height:14px}
.phone .options>#contextUsage {order:2;margin-left:auto}
.phone .options #contextChip {margin:0!important;border-radius:7px!important}
/* The list of the models scrolls between the agents and the level. */
.phone-sheet.agent-sheet.agent-sheet {display:flex;flex-direction:column;overflow:hidden}
.phone-sheet.agent-sheet::before {flex:none}
.sheet-agents {display:flex;flex:none;gap:4px;margin-bottom:6px;overflow-x:auto;scrollbar-width:none}
.sheet-agents button {
  flex:1 0 68px;display:flex;flex-direction:column;align-items:center;gap:5px;min-width:0;padding:8px 4px 6px;border:0;border-radius:8px;
  background:none;color:inherit;font:var(--font-small);
}
.sheet-agents [aria-hidden] {display:flex}
.sheet-agents span:last-child {max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sheet-agents :is(.harness,.harness svg) {width:22px;height:22px}
.sheet-agents [aria-checked=true] {background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
.sheet-agents :disabled {opacity:.4}
.sheet-note {flex:none;margin:0 10px 8px;color:var(--muted);font:var(--font-small)}
.sheet-models {flex:0 1 auto;display:flex;flex-direction:column;box-sizing:border-box}
.sheet-models.sheet-models {min-height:0}
.phone-sheet.agent-sheet .sheet-models .pop-list {flex:0 1 auto;min-height:0;overflow:hidden auto;overscroll-behavior:contain;scrollbar-width:none}
.sheet-models .pop-filter {margin-bottom:6px}
.agent-sheet.agent-sheet.choice .pop-row:has(>.from) {flex-wrap:nowrap;padding-block:0}
.agent-sheet.agent-sheet.choice .pop-row:has(>.from)>.name {flex-basis:0}
.agent-sheet.agent-sheet.choice .from {margin:0}
.sheet-level {flex:none;padding-top:4px;border-top:1px solid var(--hairline)}
.sheet-levels {display:flex;gap:2px;padding:3px;border-radius:9px;background:var(--sunken-fill);box-shadow:var(--sunken-edge);overflow-x:auto;scrollbar-width:none}
.sheet-levels button {flex:1 0 auto;height:33px;padding:0 6px;border:0;border-radius:7px;background:none;color:inherit;font:var(--font-small)}
.sheet-levels [aria-checked=true] {background:var(--bg);box-shadow:var(--raised-edge)}
.place-sheet .pop-row {width:100%;border:0;background:none;color:inherit;font:inherit;text-align:left}
.place-sheet .pop-row.chosen {background:var(--sunken-fill)}
.place-sheet .pop-row:disabled {color:var(--muted)}
.place-sheet .pop-row .name {flex:1;min-width:0}
.place-sheet .path {direction:rtl;text-align:left}
.place-sheet .pop-row .key {display:block}
/* On its side a phone is low, so the names stand next to what they name. */
@media (max-height:430px) {
  /* No state: each state has the height of the window. */
  .sheet-agents button {flex-direction:row;justify-content:center;padding-block:5px}
  /* No state: see above. */
  .sheet-level:not([hidden]) {display:flex;align-items:center;gap:8px}
  /* No state: see above. */
  .sheet-levels {flex:1;min-width:0}
}
/* The place of a chat is above its work. */
.phone #docNew>#sessionInfo {flex:none;align-self:stretch;margin:0 4px 10px}
`;
