// Lets the browser leave out the turns that are far from the view. In a long chat, each step of the agent would lay out all of them
// again. A turn is laid out once first, so the browser knows its height and nothing moves when the turn comes into the view.
const css = `
#chat>.turn,#activity>.a-turn {contain-intrinsic-height:auto 100px}
/* The last turns change all the time. A shadow and a mark can reach over the edge of a turn. */
:is(#chat,#activity)>[data-measured]:not(:nth-last-child(-n+2)) {content-visibility:auto;overflow-clip-margin:24px}
`;

module.exports = columns => {
  document.head.append(Object.assign(document.createElement('style'),{textContent:css}));
  const sizes = new ResizeObserver(entries => {
    // A chat that is not on the screen has no sizes yet.
    for (const {target,contentRect} of entries) if (contentRect.height) {
      sizes.unobserve(target);
      target.dataset.measured = '';
    }
  });
  const rows = new MutationObserver(changes => {
    for (const {addedNodes} of changes) for (const row of addedNodes) if (row.nodeType === 1) sizes.observe(row);
  });
  for (const column of columns) rows.observe(column,{childList:true});
};
