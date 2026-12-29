// A terminal of the agent with its line below. Settings → Extensions shows it next to the switch.
module.exports = ({show}) => show(`<div class="term-screen term-sample" data-light="paper" data-dark="warm"><pre style="font:12px/18px 'Fira Code',monospace">npm test
<span style="color:var(--term-color-2)">✓</span> 14 checks passed</pre></div><footer class="term-foot"><span>shop · 12s</span></footer>`,require('./styles'));
