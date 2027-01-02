// The window caption and zoom controls stay at the system scale.
const {scale} = require('phone/index');
const {withGlyph} = require('themes/glyphs');
module.exports = function createZoom(menu) {
  const style = document.createElement('style');
  style.textContent = `
    #zoomPanel {
      position:fixed; top:4px; right:154px; z-index:60;
      width:182px; height:44px; border:1px solid var(--composer-border); border-radius:20px;
      background:var(--card); box-shadow:var(--flat-effect,0 7px 16px #00000019);
      color:var(--text); font:var(--font-body); user-select:none;
    }
    #zoomPanel:not([hidden]) {display:flex; align-items:center}
    #zoomPanel output {width:60px; text-align:center; font-weight:var(--strong,600); font-variant-numeric:tabular-nums}
    #zoomPanel button {
      display:grid; place-items:center; width:28px; height:28px; border-radius:14px;
      color:color-mix(in srgb,var(--muted) 83%,var(--card));
    }
    #zoomPanel button:hover:enabled {background:var(--selected); color:var(--text)}
    #zoomPanel button:disabled {opacity:.45; cursor:default}
    #zoomPanel svg {width:14px; height:14px; stroke:currentColor; fill:none}
    #zoomPanel span {height:16px; border-left:1px solid var(--hairline); margin:0 5px}
    #zoomPanel button:last-child {width:46px}
    @media (max-width:400px) {#zoomPanel {top:44px; right:8px}}
  `;
  document.head.append(style);
  const panel = document.createElement('div');
  panel.id = 'zoomPanel';
  panel.hidden = true;
  panel.setAttribute('role','group');
  panel.setAttribute('aria-label','Zoom');
  panel.innerHTML = `
    <output aria-live="polite"></output>
    <button aria-label="Zoom out">${withGlyph('<svg viewBox="0 0 14 14"><path d="M3 7h8"/></svg>','minus')}</button>
    <button aria-label="Zoom in">${withGlyph('<svg viewBox="0 0 14 14"><path d="M1.5 7h11M7 1.5v11"/></svg>','plus')}</button>
    <span></span><button>Reset</button>`;
  document.body.append(panel);
  const [out, zoomIn, reset] = panel.querySelectorAll('button');
  function titles() {
    const {title} = require('shortcuts');
    out.title = title('zoomOut','Zoom out');
    zoomIn.title = title('zoomIn','Zoom in');
    reset.title = title('zoomReset','Reset zoom');
  }
  titles();
  require('shortcuts').watch(titles);
  const output = panel.querySelector('output');
  const caption = document.getElementById('titlebar');
  let percent = 100;
  let timeout;

  function hide() {
    clearTimeout(timeout);
    panel.hidden = true;
  }
  function scheduleHide() {
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      if (!panel.matches(':hover,:focus-within')) hide();
    }, 2000);
  }
  function restore(value) {
    percent = Math.max(70, Math.min(160, value));
    document.body.style.zoom = percent / 100 * scale;
    document.body.style.setProperty('--caption-scale', 100 / percent);
    caption.style.zoom = panel.style.zoom = 100 / percent;
    // All chats of a window and its sidebar have one zoom.
    window.demo?.onZoom?.(percent);
  }
  function change(delta) {
    menu.close();
    restore(delta ? percent + delta : 100);
    out.disabled = percent === 70;
    zoomIn.disabled = percent === 160;
    panel.hidden = false;
    output.value = percent + '%';
    scheduleHide();
  }
  function keydown(event) {
    if (event.key === 'Escape' && !panel.hidden) hide();
    else {
      const id = require('shortcuts').command(event);
      if (id === 'zoomIn') change(10);
      else if (id === 'zoomOut') change(-10);
      else if (id === 'zoomReset') change(0);
      else return;
    }
    event.preventDefault();
    event.stopPropagation();
  }
  window.addEventListener('keydown', keydown, true);
  window.addEventListener('pointerdown', event => {
    if (!panel.contains(event.target)) hide();
  }, true);
  // Clicking a control must not take the caret out of the draft.
  panel.onmousedown = event => event.preventDefault();
  panel.onpointerleave = panel.onfocusout = scheduleHide;
  out.onclick = () => change(-10);
  zoomIn.onclick = () => change(10);
  reset.onclick = () => change(0);
  if (scale !== 1) restore(100);
  return {get percent() {return percent;}, restore, hide, change, keydown};
};
