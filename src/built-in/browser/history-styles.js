// The list under the address field and the list of visits or bookmarks.
module.exports = `
.pop.address-list {min-width:0;max-width:none}
.address-list .pop-row {gap:8px;padding-block:5px}
.address-list .main {display:flex;align-items:baseline;gap:8px}
.address-list :is(.name,.desc) {min-width:0;font-size:13px}
.address-list .name {flex:0 1 auto}
.address-list .desc {flex:1 1 40%}
.address-list .ico,.visit .ico {flex:none;color:var(--muted)}
.browser.with-visits>:is(.review-stage,.review-list),.browser.with-visits .note-bar {display:none}
.visits:not([hidden]) {display:flex;flex:1;flex-direction:column;min-height:0;container-type:inline-size}
.visits-head {display:flex;align-items:center;gap:8px;padding:8px 12px}
.visits-head [hidden] {display:none}
.visits-head .pop-filter {flex:1;min-width:0;margin:0;font-size:13.2px}
.visits-list {flex:1;min-height:0;padding:0 12px 16px;overflow:auto;overscroll-behavior:contain;outline:none}
.visits-list h3 {margin:16px 8px 4px;font-size:13px;font-weight:600;color:var(--muted)}
.visits-list section:first-child h3 {margin-top:4px}
.visits-list ul {margin:0;padding:0;list-style:none}
.visits-list li {display:flex;align-items:center;border-radius:6px}
.visits-list li:is(:hover,:focus-within) {background:var(--hover)}
.visit {display:flex;flex:1;align-items:center;gap:8px;min-width:0;min-height:32px;padding:0 0 0 8px;font-size:13px;text-align:left}
.visit time {flex:none;min-width:36px;color:var(--muted);font-variant-numeric:tabular-nums}
.visit :is(.name,.desc) {min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.visit .name {flex:0 1 auto}
.visit .desc {flex:1 1 30%;color:var(--muted)}
.visit-remove {display:grid;flex:none;place-content:center;width:32px;height:32px;border-radius:6px;color:var(--muted)}
.visit-remove:hover {color:var(--text)}
.visits-list p {margin:12px 8px;color:var(--muted)}
.visits-list .minibtn {margin-left:8px}
@container (max-width:420px) {
  .visit {display:grid;grid-template-columns:auto auto minmax(0,1fr);gap:0 8px;padding-block:4px}
  .visit :is(time,.ico) {grid-row:1 / 3}
  .visit :is(.name,.desc) {grid-column:3}
  .visit .name:last-child {grid-row:1 / 3}
  .visit:not(:has(time)) {grid-template-columns:auto minmax(0,1fr)}
  .visit:not(:has(time)) :is(.name,.desc) {grid-column:2}
}
`;
