// The views of the work on a phone: rows and fields for a finger, and no part that needs a wide window.
module.exports = `
.phone .open-rows {margin-bottom:14px}
.phone .open-rows[hidden] {display:none}
.phone .open-row {display:flex;align-items:center;gap:2px}
.phone .open-row .view-row {flex:1;min-width:0}
.phone .open-row .icon-button {--plate-x:5px;--plate-y:8px;width:36px;height:42px}
.phone #documents :is(.pop-filter,.address) {height:36px}
.phone #documents .tree-row {height:36px}
.phone #documents .tree-only {width:36px;height:36px}
.phone #documents .tab-bar>button {min-height:36px}
.phone #documents .button-plate>button {min-width:36px}
/* Two columns and the steps between the files need a wide window. Another app opens on the computer, not here. */
.phone #docChanges :is(.diff-view,.file-steps),.phone #docFiles .open-with {display:none}
.phone #docChanges :is(.files-count,.files-total) {order:-1}
.phone #docChanges .files-total {margin-right:auto}
`;
