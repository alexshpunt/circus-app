// The accounts in Settings → Passwords.
module.exports = `
.passwords>div:not([hidden]) {display:grid;gap:12px}
.passwords [hidden] {display:none}
.passwords [role=status] {white-space:pre-line;overflow-wrap:anywhere}
.password-list {max-height:50vh;margin:0;padding:4px 8px;border-radius:6px;overflow-y:auto;overscroll-behavior:contain;list-style:none;background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
.password-list li {display:flex;align-items:center;gap:8px;min-height:44px}
.password-list li+li {border-top:1px solid var(--divider)}
.password-list .settings-switch {flex:1;min-width:0;min-height:44px}
.password-list .account {display:grid;flex:1;min-width:0;padding-block:4px}
.password-list .account>span {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.password-list .account>:not(.origin) {font-size:13px;line-height:18px;color:var(--muted)}
.password-review>.settings-switch {padding-inline:8px}
`;
