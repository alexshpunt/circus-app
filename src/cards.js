// A card that folds, and cards on it: the groups of the sidebar look like this, and the lists of the side panel.
const {chevron} = require('chevron');

/** The relief of a card that carries other cards. row: the height of its first line. */
exports.carrier = row => `
  background-image:var(--flat-effect,linear-gradient(var(--glint),transparent ${row}));
  box-shadow:inset 0 1px var(--rim),0 1px 2px var(--lift),0 2px 6px var(--ambient);
`;

const part = (tag, className, ...children) => {
  const node = Object.assign(document.createElement(tag),{className});
  node.append(...children);
  return node;
};
/**
 * lead: a node in front of the name. actions: buttons on the right. isCarrier: the content is cards. toggled(isOpen).
 * Returns {element, body, note(text)}. The note is the text on the right, in one line. The opened card has all of it.
 */
exports.createCard = function createCard({name,lead,actions = [],isCarrier = false,open = false,toggled}) {
  const words = part('span','card-name'),note = part('small',''),head = part('summary',''),body = part('div','card-body');
  words.textContent = name;
  head.append(...lead ? [lead] : [],words);
  head.insertAdjacentHTML('beforeend',chevron());
  head.append(note,...actions);
  const element = Object.assign(part('details',isCarrier ? 'fold-card carrier' : 'fold-card',head,body),{open});
  element.addEventListener('toggle',() => toggled?.(element.open));
  return {element,body,note(text) {
    if (note.textContent !== text) note.textContent = text;
  }};
};

// Mix only the color axes. A half-transparent layer moves the face half of the way to the surface.
exports.nested = `
  --card-source:color-mix(in oklab,var(--card-parent) var(--parent-share),var(--local-tint,var(--card-parent)));
  --surface:oklab(from var(--card-source) min(var(--card-limit),l + var(--card-step)) a b);
  --card-face:color-mix(in srgb,var(--surface) 50%,var(--card-parent));
  background-color:color-mix(in srgb,var(--surface) 50%,transparent);
`;

exports.css = `
.fold-card {border-radius:6px;background-color:var(--raised-fill);box-shadow:var(--raised-edge)}
.fold-card>summary {display:flex;align-items:center;gap:8px;min-height:36px;padding:4px 12px;border-radius:6px;list-style:none;cursor:pointer}
.fold-card>summary:hover {background:var(--raised-hover)}
.fold-card>summary:focus-visible {outline:1px solid var(--accent);outline-offset:-2px}
.fold-card>summary>.card-name {min-width:0;white-space:pre-line;overflow-wrap:anywhere}
.fold-card>summary>.chevron {margin-left:-2px}
.fold-card>summary>small {flex:1;min-width:64px;overflow:hidden;color:var(--ink-secondary);text-align:right;text-overflow:ellipsis;white-space:nowrap}
.fold-card>.card-body {padding:4px 12px 12px}
.fold-card.carrier {
  --card-face:color-mix(in srgb,var(--card-tint,var(--chrome)) var(--card-share,50%),var(--bg));
  background-color:var(--card-face);
  ${exports.carrier('36px')}
}
.fold-card.carrier>.card-body {--card-parent:var(--card-face)}
.fold-card.carrier>.card-body>:is(.fold-card,.card-empty) {${exports.nested}}
.fold-card.carrier>summary {padding-inline:8px}
.fold-card.carrier>summary>.card-name {font-weight:var(--strong,600)}
.fold-card.carrier>.card-body {display:grid;grid-template-columns:minmax(0,1fr);gap:4px;padding:0 4px 4px 30px}
/* In the place of the cards, as in an empty project of the sidebar. */
.fold-card .card-empty {padding:8px 12px;border-radius:6px;background:color-mix(in srgb,var(--raised-fill) 50%,transparent);color:var(--ink-secondary)}
`;
