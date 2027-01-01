// The finished steps of a list in one line, such as "12 done". It opens them. The step that runs and the open ones stay below it.
const {chevron} = require('chevron');
exports.css = `
.steps-done>summary {display:grid;grid-template-columns:16px minmax(0,1fr);align-items:center;border-radius:4px;color:var(--ink-secondary);list-style:none;cursor:pointer;user-select:none}
.steps-done>summary::-webkit-details-marker {display:none}
.steps-done>summary:hover {color:var(--text)}
.steps-done>summary:focus-visible {outline:1px solid var(--focus,var(--accent));outline-offset:1px}
.steps-done>summary>:first-child,.steps-done>summary>:first-child .ico {display:grid;place-items:center;height:19px}
.steps-done>summary>:last-child {height:19px}
.steps-done>summary svg {display:block;width:14px;height:14px}
`;

/** icon: the HTML of the icon of a finished step. Returns {element, show(count)}. The caller puts the list of the steps into element. */
exports.createDone = function createDone({icon,open = false,toggled}) {
  const element = Object.assign(document.createElement('details'),{className:'steps-done',open});
  element.innerHTML = `<summary data-key="steps-done"><span aria-hidden="true">${require('own-colors')(icon)}</span><span><span></span> ${chevron()}</span></summary>`;
  const words = element.querySelector('summary>span:last-child>span');
  element.addEventListener('toggle',() => toggled?.(element.open));
  return {element,show(count) {
    element.hidden = !count;
    words.textContent = count + ' done';
  }};
};
