// A menu from below on a phone, over the styles of the menu itself. Its own place, size and animation do not count here.
module.exports = `
.phone-shade {position:fixed;inset:0;z-index:300;background:#0006;animation:phone-shade .2s}
.phone-sheet.phone-sheet.phone-sheet {
  position:fixed!important;inset:auto 0 0!important;z-index:301!important;box-sizing:border-box;
  width:auto!important;min-width:0!important;max-width:none!important;height:auto!important;max-height:86%!important;margin:0!important;
  padding:0 8px 12px;border-radius:14px 14px 0 0;overflow:hidden auto;overscroll-behavior:contain;touch-action:pan-y;outline:none;
  translate:0 var(--pulled,0);animation:phone-sheet .26s cubic-bezier(.2,.8,.2,1);font:var(--font-body);
}
[popover]:is(.phone-sheet,.phone-shade) {border:0;color:var(--text)}
.phone-shade[popover] {width:auto;height:auto;margin:0;padding:0}
/* The sign that a finger can pull it. */
.phone-sheet.phone-sheet::before {content:"";display:block;position:static;width:34px;height:4px;margin:7px auto;border:0;border-radius:2px;background:var(--muted);opacity:.45}
.phone-sheet.phone-sheet.leaves {animation:phone-sheet-away .2s ease-in forwards}
.phone-shade.leaves {animation:phone-shade .2s reverse forwards}
@keyframes phone-shade {from {opacity:0}}
@keyframes phone-sheet {from {translate:0 100%}}
@keyframes phone-sheet-away {to {translate:0 100%}}
/* A row has a mark when it is chosen, and not because keys could start there. */
.phone-sheet .pop-row.sel:not(.chosen,:active) {background:none;box-shadow:none}
/* A finger needs 44px, which are 39px here. The scale of phone/index.js makes the rest. */
.phone-sheet.phone-sheet .pop-row {min-height:39px;padding-inline:10px}
.phone-sheet.phone-sheet .icon-button {--plate-x:6.5px;--plate-y:6.5px}
.phone-sheet.find-settings label {min-height:39px;align-items:center}
.phone-sheet .pop-list {max-height:none!important;overflow:visible}
.phone-sheet .pop-filter {height:39px}
.phone-sheet .menu-head {height:39px;margin:0 0 4px;padding-inline:10px;border-radius:8px}
.phone-sheet :is(.key,kbd) {display:none}
/* The rows of a menu in a menu open below their row. */
.phone-sheet .submenu {position:static!important;width:auto!important;max-width:none!important;padding:0 0 0 18px;background:none;box-shadow:none}
@media (prefers-reduced-motion:reduce) {.phone-sheet.phone-sheet.phone-sheet,.phone-shade {animation-duration:1ms}}
`;
