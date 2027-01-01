// The gaps around raised buttons, for every check that opens a view with a bar or a card. It runs in the page.
// Compares the painted plates, not the hit areas: a plate can be a pseudo-element or lie inside a transparent border.
function uneven() {
  const all = root => [...root.querySelectorAll('*')].flatMap(el => [el,...el.shadowRoot ? all(el.shadowRoot) : []]);
  const parent = el => el.parentElement ?? el.getRootNode().host;
  const px = value => parseFloat(value) || 0;
  // A bar ends at its line. A bar without one only groups the bars inside.
  const isBar = el => el.matches('.titlebar') || el.matches('.pane-head,.sidebar-head,.review-head,.review-bar')
    && el.checkVisibility() && getComputedStyle(el).display !== 'contents' && px(getComputedStyle(el).borderBottomWidth) > 0;
  const clear = color => color === 'transparent' || /(, |\/ )0\)$/.test(color);
  const plate = el => ['::before','::after'].map(part => getComputedStyle(el,part))
    .find(style => style.content !== 'none' && style.boxShadow !== 'none' && style.position === 'absolute');
  const paints = el => {
    const style = getComputedStyle(el);
    // The paper of the chat is the page, and its fill makes no card. The side panel on it is an area with edges.
    if (el.id === 'main') return false;
    return isBar(el) || el.matches('#main:not(.tiled) #documents') || !clear(style.backgroundColor) || style.backgroundImage !== 'none' || style.boxShadow !== 'none';
  };
  const raised = el => plate(el) || getComputedStyle(el).boxShadow !== 'none';
  const inner = el => {
    const {left,right,top,bottom} = el.getBoundingClientRect(),style = getComputedStyle(el);
    return {left:left+px(style.borderLeftWidth),right:right-px(style.borderRightWidth),
      top:top+px(style.borderTopWidth),bottom:bottom-px(style.borderBottomWidth)};
  };
  const painted = el => {
    const part = plate(el);
    if (!part) return el.getBoundingClientRect();
    const box = inner(el);
    return {left:box.left+px(part.left),right:box.right-px(part.right),top:box.top+px(part.top),bottom:box.bottom-px(part.bottom)};
  };
  const name = el => (el.id ? '#'+el.id : el.className || el.textContent.trim())+(el.title ? ' “'+el.title+'”' : '');
  const problems = [];
  const plates = new Map();
  const round = value => Math.round(value*10)/10;
  let measured = 0;
  for (const el of all(document)) {
    // A search or a draft can have a bare input inside a padded field. Count the space up to the visible ring.
    if (el.matches('textarea,input:not([type]),input:is([type=text],[type=password],[type=search],[type=url],[type=email]),.ProseMirror[contenteditable=true]')
        && el.checkVisibility({visibilityProperty:true,opacityProperty:true})) {
      const style = getComputedStyle(el),zoom = el.currentCSSZoom ?? 1;
      const field = style.outlineStyle === 'none' ? el.closest('.draft-shell,.number-field,.find-field') ?? el : el;
      const edge = field.getBoundingClientRect(),box = el.getBoundingClientRect(),frame = getComputedStyle(field);
      const inset = frame.outlineStyle === 'none' ? 0 : -px(frame.outlineOffset);
      const left = (box.left-edge.left)/zoom+px(style.borderLeftWidth)+px(style.paddingLeft)-Math.max(inset,px(frame.borderLeftWidth));
      const right = (edge.right-box.right)/zoom+px(style.borderRightWidth)+px(style.paddingRight)-Math.max(inset,px(frame.borderRightWidth));
      if (Math.min(left,right) < 3.95) problems.push(`${name(el) || el.localName}: text has ${round(left)}px on the left and ${round(right)}px on the right`);
    }
    // The icon before a name is as far from the left edge of its plate as from the top.
    if (el.matches('.head-name,#paneTitle,#updateButton:not(.icon-button),.chat-tab') && el.checkVisibility({visibilityProperty:true})) {
      const icon = el.querySelector('svg,img')?.getBoundingClientRect(),edge = painted(el);
      if (icon && Math.abs(icon.left-edge.left-icon.top+edge.top) > .6) problems.push(`${name(el)}: the icon is ${round(icon.left-edge.left)} from the left and ${round(icon.top-edge.top)} from the top`);
    }
    if (el.matches('button') && el.checkVisibility({visibilityProperty:true}) && !el.innerText.trim() && !el.closest('[title]')) problems.push(`${name(el)}: an icon without a tooltip, ${el.getAttribute('aria-label')}`);
    if (!el.matches('button') || !raised(el) || !el.checkVisibility({visibilityProperty:true,opacityProperty:true})) continue;
    // An icon alone in a button is in the center of its plate. In .icon-button the plate and the icon have one size everywhere.
    const icons = [...el.querySelectorAll('svg,img')].filter(icon => icon.checkVisibility());
    if (icons.length === 1 && !el.innerText.trim()) {
      const plate = painted(el),icon = icons[0].getBoundingClientRect(),zoom = el.currentCSSZoom ?? 1;
      const off = [(icon.left+icon.right-plate.left-plate.right)/2,(icon.top+icon.bottom-plate.top-plate.bottom)/2].map(value => round(value/zoom));
      if (off.some(value => Math.abs(value) > .2)) problems.push(`${name(el)}: the icon is off the center by ${off}`);
      const sizes = [plate.right-plate.left,plate.bottom-plate.top,icon.width,icon.height].map(value => round(value/zoom));
      if (el.matches('.icon-button') && String(sizes) !== '26,26,16,16') problems.push(`${name(el)}: plate and icon ${sizes} instead of 26,26,16,16`);
      if (el.closest('.pane-head,.sidebar-head,#titlebar') && !el.matches('.icon-button')) problems.push(`${name(el)}: a header button that is not the shared one`);
    }
    let holder = parent(el);
    while (holder && holder !== document.body && !paints(holder)) holder = parent(holder);
    if (!holder || holder === document.body) continue;
    const a = painted(el),b = inner(holder);
    // The title bar lies over the headers of the panes, so its buttons stand in one row with theirs.
    const line = holder.matches('.titlebar,.pane-head,.sidebar-head') ? document : holder;
    if (!plates.has(line)) plates.set(line,[]);
    plates.get(line).push({el,a,bar:(isBar(holder) || holder.matches('.feedback-popup')) && b});
    const gap = {top:a.top-b.top,bottom:b.bottom-a.bottom,left:a.left-b.left,right:b.right-a.right};
    // A scrolled card cuts its content anywhere, so its bottom edge on the screen is not the end of the content.
    if (holder.scrollHeight - holder.clientHeight - holder.scrollTop > 1) continue;
    // A gap over 24px belongs to the text above or beside the button, not to the edge.
    const near = side => gap[side] >= 0 && gap[side] <= 24;
    if (Object.values(gap).some(value => value < -.5) || !near('bottom')) continue;
    measured++;
    // Only a card has edges at the sides. The controls of a bar or a strip follow the column of the page.
    const card = !isBar(holder) && getComputedStyle(holder).boxShadow !== 'none';
    // In a row with two lines a button stands in the middle, in one column with the button of its group.
    const sides = card && !holder.matches('.two-lines') ? ['top','left','right'] : ['top'];
    const wrong = sides.filter(side => near(side) && Math.abs(gap[side]-gap.bottom) > .6);
    if (wrong.length) problems.push(`${name(el)} in ${name(holder)}: `+['bottom',...wrong].map(side => side+' '+gap[side].toFixed(1)).join(', '));
  }
  // Small buttons stand 4px apart everywhere, buttons with text of 32px 8px. The cells of one plate touch.
  // To every edge of a bar and the comment popup it is 8px. In a card of the tree it is 4px, see insets.cjs.
  for (const list of plates.values()) for (const {el,a,bar} of list) {
    const zoom = el.currentCSSZoom ?? 1,step = (a.bottom-a.top < 30*zoom ? 4 : 8)*zoom;
    const edge = 8*zoom;
    const next = list.filter(other => other.a.left >= a.right-.5 && other.a.top < a.bottom && other.a.bottom > a.top)
      .sort((one,two) => one.a.left-two.a.left)[0];
    const between = next && next.a.left-a.right;
    // A line divides two bars, and a wider space divides two groups. A group pushed to the right keeps at least the step.
    const divided = next?.bar && next.bar.left >= a.right;
    const pushed = between >= step && [next.el,next.el.parentElement].some(at => String(at.computedStyleMap().get('margin-left')) === 'auto');
    if (next && !divided && !pushed && between > .6 && between <= 15 && Math.abs(between-step) > .25) problems.push(`${name(el)} to ${name(next.el)}: ${between.toFixed(1)} instead of ${step}`);
    if (!bar) continue;
    for (const [side,gap] of [['left',a.left-bar.left],['right',bar.right-a.right],['top',a.top-bar.top],['bottom',bar.bottom-a.bottom]])
      if (gap >= 0 && gap <= 24 && Math.abs(gap-edge) > .25) problems.push(`${name(el)} at the ${side} edge: ${gap.toFixed(1)} instead of ${edge}`);
  }
  return {measured,problems};
}

module.exports = uneven;
