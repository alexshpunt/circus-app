// What a view shows, to compare it with the same view in a narrow place. Both functions run in the page.
// A part is a control, a picture or a text of its own. It is lost when it is hidden, cut off or under another part.
const CONTROLS = 'button,input,select,textarea,a[href],[contenteditable=true],[role=button],[role=tab],[role=slider],[role=radio],[role=menuitem],[role=switch]';

// Remembers the visible parts of the views that match the selector.
function remember(scope,{selector,controls}) {
  const all = root => [root.shadowRoot,root].flatMap(part => part ? [...part.querySelectorAll('*')].flatMap(el => [el,...el.shadowRoot ? all(el.shadowRoot) : []]) : []);
  const shown = el => el.checkVisibility({visibilityProperty:true,opacityProperty:true});
  const views = all(document).filter(el => el.matches(selector) && shown(el));
  const parts = new Set(views.flatMap(all).filter(el => {
    const {width,height} = el.getBoundingClientRect();
    if (!shown(el) || width < 2 || height < 2 || el.parentElement?.closest('svg')) return false;
    return el.matches(controls+',svg,img,canvas,video') || [...el.childNodes].some(node => node.nodeType === 3 && node.data.trim());
  }));
  window.keptParts = [...parts];
  return parts.size;
}

function lost(scope,{controls,apart,heads}) {
  const parent = el => el.assignedSlot ?? el.parentElement ?? el.getRootNode().host;
  const shown = el => el.checkVisibility({visibilityProperty:true,opacityProperty:true});
  const label = el => el.title || el.getAttribute('aria-label') || '';
  const name = el => {
    const own = el.id ? '#'+el.id : el.localName+[...el.classList].map(value => '.'+value).join('');
    const said = label(el) || el.textContent.trim().replace(/\s+/g,' ').slice(0,30),holder = el.closest(controls);
    return own+(said ? ' “'+said+'”' : '')+(holder && holder !== el ? ' in '+(label(holder) || holder.textContent.trim().slice(0,30)) : '');
  };
  // The rest of the box after the ancestors cut it. A part that a scroll brings into view is not cut.
  const rest = el => {
    let {left,right,top,bottom} = el.getBoundingClientRect(),position = getComputedStyle(el).position;
    for (let up = parent(el); up && up !== document.documentElement; up = parent(up)) {
      const style = getComputedStyle(up);
      const holds = style.position !== 'static' || style.transform !== 'none' || style.containerType !== 'normal';
      if (position === 'fixed' || position === 'absolute' && !holds) continue;
      const box = up.getBoundingClientRect();
      if (/auto|scroll/.test(style.overflowX)) [left,right] = [box.left,box.right];
      else if (style.overflowX !== 'visible') [left,right] = [Math.max(left,box.left),Math.min(right,box.right)];
      if (/auto|scroll/.test(style.overflowY)) [top,bottom] = [box.top,box.bottom];
      else if (style.overflowY !== 'visible') [top,bottom] = [Math.max(top,box.top),Math.min(bottom,box.bottom)];
      position = style.position;
    }
    return {width:Math.min(right,innerWidth)-Math.max(left,0),height:Math.min(bottom,innerHeight)-Math.max(top,0)};
  };
  const onTop = (x,y) => {
    let hit = document.elementFromPoint(x,y);
    while (hit?.shadowRoot?.elementFromPoint(x,y) && hit.shadowRoot.elementFromPoint(x,y) !== hit) hit = hit.shadowRoot.elementFromPoint(x,y);
    return hit;
  };
  const inside = (el,holder) => {
    for (let up = el; up; up = parent(up)) if (up === holder) return true;
    return false;
  };
  const problems = [];
  for (const el of window.keptParts) {
    // A view that draws its parts anew has no old ones to compare.
    if (!el.isConnected || heads && el.closest(heads)) continue;
    const holder = el.closest(controls),control = holder === el,picture = el.matches('svg,img,canvas,video');
    if (!shown(el)) {
      if (el.closest(apart)) continue;
      // Names without room are in the list behind the dots.
      const dots = el.closest('.breadcrumbs')?.querySelector('[aria-haspopup]');
      if (dots && shown(dots)) continue;
      // A word may go when the icon and the tooltip of its button stay.
      const icon = holder && !control && !picture && label(holder) && [...holder.querySelectorAll('svg,img')].some(part => shown(part) && !part.closest('.chevron'));
      if (!icon) problems.push(name(el)+' is hidden');
      continue;
    }
    const box = el.getBoundingClientRect(),left = rest(el);
    const least = control || picture && box.width <= 40 ? box : {width:Math.min(box.width,12),height:Math.min(box.height,8)};
    if (box.width < 2 || box.height < 2) problems.push(name(el)+' has no room');
    else if (left.width < least.width-1.5 || left.height < least.height-1.5) problems.push(`${name(el)} is cut to ${Math.round(left.width)}×${Math.round(left.height)} of ${Math.round(box.width)}×${Math.round(box.height)}`);
    else if (control) {
      const x = box.left+box.width/2,y = box.top+box.height/2,hit = onTop(x,y);
      // Content that is scrolled away has another part at its place. At the very edge the browser rounds to a pixel.
      let scrolled = false;
      for (let up = parent(el); up; up = parent(up)) if (/auto|scroll/.test(getComputedStyle(up).overflow)) {
        const area = up.getBoundingClientRect();
        scrolled ||= x < area.left+1 || x > area.right-1 || y < area.top+1 || y > area.bottom-1;
      }
      if (hit && !scrolled && !inside(hit,el) && !inside(el,hit)) problems.push(name(el)+' is under '+name(hit));
    }
  }
  return problems;
}

// A narrow panel puts its tree behind the button of the open file. A panel that takes the place of the chat has nothing
// left to spread over. A draft of two lines is in the Markdown editor instead of the plain field.
const options = {controls:CONTROLS,apart:'.file-tree,#expandPanel,#input'};
module.exports = {
  remember:(frame,selector) => frame.evaluate(remember,{...options,selector}),
  lost:(frame,noHeads) => frame.evaluate(lost,{...options,heads:noHeads && '.pane-head'})
};
