// Settings → All agents: the agents that the user added.
module.exports = `
.own-agents,.own-list,.own-add {display:grid;gap:12px;min-width:0}
.own-agents [hidden] {display:none}
.settings-page>.is-adding:has(>.own-agents)>:not(.own-agents) {display:none}
.own-add .settings-head>p {flex:1}
.own-agents li {position:relative}
.own-who {display:flex;align-items:center;gap:10px}
.own-mark {display:grid;flex:none;width:20px;height:20px}
.own-mark>* {width:20px;height:20px}
.own-who b {font-weight:600}
.own-who small {display:-webkit-box;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:2}
.own-command {font:var(--font-code)}
/* An agent without a mark has the sign of a terminal. */
.own-mark>.harness {fill:none;stroke:currentColor;stroke-width:1.2;stroke-linecap:round;stroke-linejoin:round}
/* The marks of the registry are black shapes. */
.own-mark>img {object-fit:contain}
[data-theme=ink] .own-mark>img {filter:invert(.85)}
`;
