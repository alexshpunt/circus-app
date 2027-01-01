// A terminal of the agent with its line below. Settings → Extensions shows it next to the switch.
// No state: Settings runs it from its text, so the browser does not count it. “Extensions: all are on” shows it.
module.exports = ({show}) => show(`<div class="term-screen term-sample"><pre style="font:12px/18px 'Fira Code',monospace">npm test
<span style="color:var(--term-color-2)">✓</span> 14 checks passed</pre></div><footer class="term-foot"><span>shop · 12s</span></footer>`,require('./styles'));
