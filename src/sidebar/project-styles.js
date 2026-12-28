module.exports = `${require('look-choices')}${require('icon-picker').css}
.project {border-radius:var(--radius)}
:is(#tree,#sections) > .project, #preview:not(.nested) .project {
  background-image:linear-gradient(var(--glint),transparent var(--row));
  box-shadow:inset 0 1px var(--rim),0 1px 2px var(--lift),0 2px 6px var(--ambient);
}
/* A project is a card, open or closed. Its chats are cards on it, so it is never a recess. */
.entry.project {min-width:min-content}
/* Size the card to the nesting depth, not the length of a chat or project name. */
.entry.project .row {contain:inline-size;min-width:170px}
.project > .children {margin-top:0;padding-right:var(--gap);padding-bottom:var(--gap)}
.group {color:var(--ink)}
nav:not(.dragging) .group:hover {background:color-mix(in srgb,var(--surface) 60%,var(--hover))}
.project-icon {stroke-width:1.55}
.project-icon.solid {fill:color-mix(in srgb,currentColor 30%,transparent)}
/* An outline as a shape, over its fill. */
.project-icon.drawn {fill:currentColor;stroke:none}
.project-icon .body {opacity:.3}
/* The field takes the place of the name: the text does not move. */
.renaming input[type=text] {flex:1;height:26px;margin-left:-4px;padding:0 3px;font-weight:600;user-select:text}
/* One choice of a project, next to its row. */
.confirm.piece {display:grid;gap:8px;width:min(272px,calc(100% - 16px))}
.confirm.piece :is(p,label) {margin:0}
.piece .error:empty {display:none}
#appearance {display:grid;gap:10px}
#preview {background:var(--paper);padding:10px;border-radius:var(--radius)}
#preview .group {padding:0 var(--step);gap:var(--step)}
fieldset,legend {border:0;padding:0;margin:0}
legend {margin-bottom:4px}
#tint {margin:0;width:16px;height:16px}
`;
