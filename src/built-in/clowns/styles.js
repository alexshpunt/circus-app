module.exports = `
.clown-routines {display:grid;grid-template-columns:minmax(0,1fr);gap:8px;padding:8px;container-type:inline-size}
.clown-routines [hidden] {display:none!important}
.clown-list {display:grid;grid-template-columns:minmax(0,1fr);gap:4px}
.clown-acts {display:flex;flex-wrap:wrap;gap:4px}
.clown-acts .minibtn:disabled {opacity:.5}
.clown-run {display:flex;align-items:center;gap:8px;width:100%;color:inherit}
.clown-run>span {flex:1;min-width:0;overflow:hidden;text-align:left;text-overflow:ellipsis;white-space:nowrap}
.view-row.clown-run>:is(span,small) {font:var(--font-body)}
.clown-run>small {flex:none;color:var(--ink-secondary);font-variant-numeric:tabular-nums}
.clown-run.is-failed>.clown-state {color:var(--err)}
.view-row.clown-run.is-important>.clown-state {color:var(--ok);font-weight:600}
.clown-empty {display:grid;gap:4px;padding:12px;color:var(--ink-secondary)}
.clown-empty strong {color:var(--text)}
/* One size for all text. Only the color and the weight tell the parts apart. */
.clown-routines,.routine-page {font:var(--font-body)}
:is(.clown-routines,.routine-page) :is(small,time,button,.settings-switch>span) {font:inherit}
.routine-head {color:inherit;text-align:left;cursor:pointer}
.routine-icon {display:inline-grid;flex:none;width:16px;height:16px}
.routine-icon svg {width:16px;height:16px}
.clown-list :is(b,strong) {font-weight:600}
.clown-state,.day-title small {color:var(--ink-secondary);font-variant-numeric:tabular-nums}
.is-failed .clown-state,.is-bad small,small.is-bad {color:var(--err)}
.clown-list .is-important .clown-state {color:var(--ok);font-weight:600}

.clown-sight,.clown-projects {display:grid;grid-template-columns:minmax(0,1fr)}
.clown-sight [hidden] {display:none}
.clown-sight>small {color:var(--ink-secondary)}
.clown-sight>.clown-own {margin:-4px 0 4px 24px}
.clown-sight>small:empty {display:none}
.clown-projects>label {padding-left:calc(var(--depth) * 24px)}
.clown-projects span {min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.clown-projects label:has(:disabled) {opacity:.5}

/* The timeline */
.is-time {gap:2px}
.day-name {margin:12px 0 4px 12px;color:var(--ink-secondary);font-weight:600}
.day-name:first-child {margin-top:0}
.day-row {cursor:pointer;display:grid;grid-template-columns:40px 28px minmax(0,1fr);width:100%;padding:6px 12px 6px 8px;border-radius:6px;color:inherit;text-align:left}
.day-row>time {padding-top:1px;color:var(--ink-secondary);font-variant-numeric:tabular-nums}
.day-row>.routine-icon {position:relative;justify-self:center;margin-top:2px}
.day-row>.routine-icon::after {content:'';position:absolute;top:21px;left:7.5px;width:1px;height:calc(100% + 12px);background:var(--divider)}
.day-row:hover {background:var(--raised-hover)}
.day-words {display:grid;min-width:0;gap:1px}
.day-title {display:flex;align-items:baseline;gap:8px;min-width:0}
.day-title b {flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.day-title small {flex:none}
.day-text {display:-webkit-box;overflow:hidden;color:var(--ink-secondary);-webkit-box-orient:vertical;-webkit-line-clamp:2}
.day-next {border-radius:6px;background:var(--raised-fill);box-shadow:var(--raised-edge);margin-block:2px}
.day-next>.day-row>.routine-icon::after {display:none}
.day-next.is-running {background:color-mix(in srgb,var(--accent) 12%,var(--raised-fill))}
.day-next.is-waiting {background:color-mix(in srgb,var(--call) 14%,var(--raised-fill))}
.is-past.is-done b {font-weight:400}
.day-now {display:flex;align-items:center;gap:8px;margin:6px 0 6px 8px;color:var(--panel-accent);font-weight:600;font-variant-numeric:tabular-nums}
.day-now::after {content:'';flex:1;height:2px;border-radius:1px;background:currentColor}

.day-rest {justify-self:start;min-height:28px;margin:6px 0 0 4px;padding:0 8px;border-radius:6px;color:var(--ink-secondary);text-align:left}
.day-rest:hover {background:var(--raised-hover);color:var(--text)}

.clown-bar .tab-row {flex:1 1 auto}

/* The whole set: cards in a card, as the projects */
.set-row {display:flex;align-items:center;gap:8px;padding-right:12px;border-radius:6px;background:var(--raised-fill);box-shadow:var(--raised-edge)}
.set-row:hover {background:var(--raised-hover)}
.set-head {display:grid;flex:1;grid-template-columns:16px minmax(0,1fr);gap:8px;min-width:0;min-height:36px;padding:8px 0 8px 12px;border-radius:6px}
.set-head>.routine-icon {margin-top:1px}
.set-row.is-off :is(.routine-icon,.day-title b) {opacity:.6}

/* The page of one routine */
.routine-page {display:grid;grid-template-columns:minmax(0,1fr);gap:8px;padding:8px}
.routine-page [hidden] {display:none!important}
.routine-page .settings-switch {padding:0 12px}
.page-top {display:flex;align-items:center;gap:8px;min-height:32px;padding-right:12px}
.page-top strong {flex:0 1 auto;min-width:0;overflow:hidden;font:var(--font-title);text-overflow:ellipsis;white-space:nowrap}
.page-state {flex:1 0 auto;color:var(--ink-secondary);text-align:right}
.page-state.is-bad {color:var(--err)}
:is(.page-state.needs,.is-waiting>.clown-state,.is-waiting .day-title small) {color:var(--call-ink);font-weight:600}
.routine-page small {color:var(--ink-secondary);}
.page-origin {padding:0 12px;color:var(--ink-secondary)}
.page-ask {flex-basis:100%;padding:0 12px 4px}
.page-origin:empty,.page-changed:empty {display:none}
.page-changed {display:flex;align-items:center;gap:8px;padding:6px 6px 6px 12px;border-radius:6px;background:color-mix(in srgb,var(--accent) 12%,var(--raised-fill))}
.page-changed span {flex:1;min-width:0}
.page-facts {display:grid;gap:12px;margin:0;padding:12px;border-radius:6px;background:var(--raised-fill);box-shadow:var(--raised-edge)}
.page-facts>div {display:grid;gap:2px}
.page-facts dt {display:flex;align-items:center;gap:8px;font-weight:600}
.page-facts dd {margin:0 0 0 24px;overflow-wrap:anywhere;white-space:pre-line;user-select:text}
.page-facts .page-note {color:var(--ink-secondary);}
.page-runs {display:grid;grid-template-columns:minmax(0,1fr);gap:4px;justify-items:start}
.page-runs .card-empty {padding:4px 12px;color:var(--ink-secondary)}
:is(.clown-routines,.routine-page) :is(button,input,textarea):focus-visible {outline:2px solid var(--accent);outline-offset:-2px}
`;
