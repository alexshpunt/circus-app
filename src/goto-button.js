// The button at a row that goes to the page or the place behind it, because a press on the row itself unfolds it. As in History, it is
// a thin line without a plate, and it shows on hover of its row and with the keys.
const sign = require('goto-icon');

/** title: where it goes, such as "Open the task SHOP-4". */
const gotoButton = (title, press, key) => {
  const button = Object.assign(document.createElement('button'),{type:'button',className:'icon-button goto-button',title,ariaLabel:title,innerHTML:sign});
  if (key) button.dataset.key = key;
  button.onclick = press;
  return button;
};

const css = `
.goto-button.goto-button {--plate-x:0px;--plate-y:0px;color:var(--icon);opacity:0}
.goto-button.goto-button.goto-button.goto-button:hover {background:var(--hover);color:var(--icon-hover)}
.goto-button.goto-button.goto-button:focus-visible {outline:2px solid var(--focus,var(--accent));outline-offset:-1px}
:is(:hover,:focus-within)>.goto-button.goto-button {opacity:1}
@media (hover:none) {
  .goto-button.goto-button {opacity:1}
}
`;
module.exports = {gotoButton,css};
