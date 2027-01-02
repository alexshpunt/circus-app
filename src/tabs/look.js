// The look of a tab, the same in every row of Circus: a sheet of paper that goes over into what it opens.
// A row stands in a bar with a line. The chosen tab lies over the line, in the color of the view below it.
const {cross} = require('cross'),ownColors = require('own-colors');
const SHORT_NAME = 10;
// The least width of a tab with a long name, and the fade at an end of the row where more tabs are. In px.
const LONG_TAB = 112,FADE = 24;
const chosen = ':has(>[aria-selected=true])';

/**
 * .tab-row: the row, which scrolls when it is too short. .tab-bar: a bar inside a view, next to it can stand buttons.
 * The button for a new tab stands right behind the row: its plate is 2px from the last tab. --row-gap: the gap of the bar.
 * .hanging: such a bar below the view. --tab-under and --tab-ink: the colors of the view. --tab-fill: a color of the tab itself.
 */
exports.css = `
.tab-row {
  display:flex;align-items:flex-end;align-self:stretch;min-width:0;margin-bottom:-1px;overflow-x:auto;scrollbar-width:none;user-select:none;
  mask-image:linear-gradient(90deg,transparent,#000 var(--more-before,0px) calc(100% - var(--more-after,0px)),transparent);
}
.tab-row::-webkit-scrollbar {display:none}
.tab-row+.icon-button {margin-left:calc(-1*var(--row-gap,0px))}
.tab {
  --plate-top:3px;--plate-height:26px;
  position:relative;isolation:isolate;box-sizing:border-box;display:flex;align-items:center;flex:0 1000 auto;
  min-width:min-content;max-width:100%;height:39px;padding-bottom:6px;border:1px solid transparent;border-bottom:0;
  color:var(--ink-secondary);font:var(--font-body);
}
/* A name is whole while the row has room. Then the names of the others get shorter first, and this one after them. */
.tab${chosen} {
  flex-shrink:1;border-color:var(--sidebar-rule);border-radius:8px 8px 0 0;
  background:var(--tab-under,var(--paper-fill,var(--bg)));box-shadow:inset 0 1px var(--rim);color:var(--tab-ink,var(--text));
}
/* With several panes only one tab has the keys. */
.tab.in-use {box-shadow:inset 0 2px var(--panel-accent)}
.tab:not(${chosen})::before {
  content:'';position:absolute;inset:var(--plate-top) 2px auto;height:var(--plate-height);z-index:-1;border-radius:var(--corner,6px);
  background:var(--tab-fill,none);pointer-events:none;
}
.tab:not(${chosen}):hover::before {background:var(--tab-fill,none) color-mix(in srgb,var(--text) 7%,transparent)}
.tab:not(${chosen})+.tab:not(${chosen})::after {
  content:'';position:absolute;left:-1px;top:calc(var(--plate-top) + var(--plate-height)/2 - 8.5px);width:1px;height:17px;
  background:color-mix(in srgb,var(--ink-secondary) 24%,transparent);pointer-events:none;
}
.tab.tab>[role=tab] {
  display:flex;align-items:center;justify-content:flex-start;gap:6px;flex:1;min-width:0;height:100%;padding:0 9px 0 8px;
  color:inherit;font:inherit;white-space:nowrap;zoom:1;cursor:pointer;
}
.tab.tab>[role=tab]:has(+.dismiss) {padding-right:2px}
.tab.tab>[role=tab]:disabled {cursor:default}
.tab :is(.ico,svg,img) {display:block;flex:none;width:16px;height:16px}
.tab bdi {flex:0 1 auto;min-width:max-content;overflow:hidden;text-align:left;text-overflow:ellipsis}
.tab bdi.long {min-width:0}
/* Never wider than the name needs. The row does not count such a minimum in its own width, and would scroll next to free room. */
.tab:has(.long) {min-width:calc-size(max-content,min(size,${LONG_TAB}px,100%))}
.tab${chosen}:has(.long) {min-width:calc-size(max-content,min(size,216px,100%))}
/* In a short row the chosen tab stays between the fades, so that its cross is clear. */
.tab${chosen}:has(.long):not(:only-child) {min-width:calc-size(max-content,min(size,216px,100% - ${2*FADE}px))}
/* The name keeps the width of its bold form, so that a choice moves nothing. */
.tab bdi::after {content:attr(data-name);display:block;height:0;overflow:hidden;visibility:hidden;font-weight:var(--strong,600)}
.tab${chosen} bdi {font-weight:var(--strong,600)}
.tab.tab>.dismiss {
  position:relative;display:grid;place-items:center;flex:none;width:24px;min-width:0;height:24px;margin-right:3px;padding:0;
  border-radius:5px;color:inherit;zoom:1;
}
.tab.tab>.dismiss::before {content:none;position:absolute;inset:0;z-index:-1;border-radius:5px;background:color-mix(in srgb,currentColor 9%,transparent)}
.tab.tab>.dismiss:hover::before {content:''}
.tab>.dismiss svg {opacity:.4}
.tab:is(:hover,:focus-within)>.dismiss svg,.tab>[aria-selected=true]~.dismiss svg {opacity:.75}
.tab>.dismiss:hover svg {opacity:1}
.tab.tab>button:focus-visible {outline:1px solid var(--row-focus);outline-offset:-3px;border-radius:7px}
.tab.dragged {opacity:.45}

.tab-bar.tab-bar {
  box-sizing:border-box;flex:none;display:flex;align-items:center;height:var(--bar-height);padding-block:0;padding-left:calc(2*var(--edge-gap));
  zoom:var(--caption-scale,1);background:var(--strip-in);
}
.tab-bar.tab-bar button {zoom:1}
.tab-bar.hanging {border-top:1px solid var(--sidebar-rule);border-bottom:0}
.hanging .tab-row {align-items:flex-start;margin-block:-1px 0}
.hanging .tab {--plate-top:9px;padding-block:6px 0;border-top:0;border-bottom:1px solid transparent}
.hanging .tab${chosen} {border-color:var(--sidebar-rule);border-radius:0 0 8px 8px;box-shadow:none}
`;

/** A tab without a name yet. closes: it has a cross, the button .dismiss. */
exports.createTab = ({closes = true} = {}) => {
  const tab = document.createElement('div');
  tab.className = 'tab';
  tab.innerHTML = '<button type="button" role="tab"><bdi></bdi></button>' +
    (closes ? `<button type="button" class="dismiss" tabindex="-1">${cross}</button>` : '');
  return tab;
};
/**
 * Keeps the chosen tab in view, and fades the ends of the row where more tabs are. Call it once for each row.
 * Returns show(), which brings the chosen tab into view also after the user scrolled away.
 */
exports.followRow = row => {
  let seen = '',shown;
  const fade = () => {
    const rest = row.scrollWidth-row.clientWidth-row.scrollLeft;
    row.style.setProperty('--more-before',row.scrollLeft > 1 ? FADE+'px' : '0px');
    row.style.setProperty('--more-after',rest > 1 ? FADE+'px' : '0px');
  };
  const follow = () => {
    const tab = row.querySelector('.tab'+chosen),size = [row.clientWidth,row.scrollWidth,row.children.length].join();
    // The user can scroll away from the chosen tab, until another one is chosen or the row changes.
    if (tab && row.clientWidth && (tab !== shown || size !== seen)) {
      const left = tab.offsetLeft-row.firstElementChild.offsetLeft;
      // The fade lies over the neighbors and not over the chosen tab.
      const start = left-(tab.previousElementSibling ? FADE : 0),end = left+tab.offsetWidth+(tab.nextElementSibling ? FADE : 0);
      row.scrollLeft = Math.min(start,Math.max(row.scrollLeft,end-row.clientWidth));
      shown = tab;
      seen = size;
    }
    fade();
  };
  row.addEventListener('scroll',fade,{passive:true});
  new ResizeObserver(follow).observe(row);
  new MutationObserver(follow).observe(row,{subtree:true,childList:true,characterData:true,attributeFilter:['aria-selected']});
  return () => {
    shown = null;
    follow();
  };
};
/** The least width of a row that can show each of its tabs whole, one at a time, with its cross and outside of the fades. */
exports.leastWidth = row => {
  const widths = [...row.children].map(tab => tab.querySelector('.long') ? LONG_TAB : tab.getBoundingClientRect().width/tab.currentCSSZoom);
  return Math.min(widths.reduce((sum,width) => sum+width,0),Math.max(0,...widths)+2*FADE);
};
/** icon: the markup of a drawing. A long name gets shorter in a full row, a short one never. */
exports.nameTab = (tab, name, icon = '') => {
  const button = tab.querySelector('[role=tab]'),label = button.querySelector('bdi');
  if (label.textContent !== name) {
    label.textContent = label.dataset.name = name;
    label.classList.toggle('long',name.length > SHORT_NAME);
  }
  if (tab.icon === icon) return;
  tab.icon = icon;
  while (button.firstChild !== label) button.firstChild.remove();
  button.insertAdjacentHTML('afterbegin',ownColors(icon));
};
exports.chooseTab = (tab, isChosen) => {
  const button = tab.querySelector('[role=tab]');
  button.setAttribute('aria-selected',String(isChosen));
  button.tabIndex = isChosen ? 0 : -1;
};
