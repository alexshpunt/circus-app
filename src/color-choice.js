// The choice of a color for a chat or a project: a row of ready colors, and the rainbow that opens the picker for any
// other one.
const createColorPicker = require('color-picker');

/**
 * colors: {name: value of CSS}, the ready ones. choose(color): the user chose a name, '#rrggbb' or '' for none.
 * toggled(open): the picker opened or closed, so the size is another one.
 */
module.exports = function createColorChoice({colors,choose,toggled = () => {}}) {
  const element = document.createElement('fieldset');
  element.className = 'color-choices';
  const square = (name, drawing) => `<label title="${name || 'No color'}"><input type="radio" name="color" value="${name}" aria-label="${name || 'No color'}">${drawing}</label>`;
  element.innerHTML = `<legend>Color</legend>
    <div class="look-choices">${square('','<span class="look-none"></span>')}${Object.entries(colors).map(([name,value]) => square(name,`<span style="background:${value}"></span>`)).join('')}
      <button type="button" class="look-more custom-color" title="Custom color" aria-label="Custom color" aria-expanded="false"><span></span></button></div>
    <div class="look-extra" hidden></div>`;
  const more = element.querySelector('.custom-color'),panel = element.querySelector('.look-extra');
  const picker = createColorPicker(panel,take);
  let chosen = '';

  function show(color = '') {
    chosen = color;
    for (const input of element.querySelectorAll('[name=color]')) input.checked = input.value === color;
    const isCustom = color.startsWith('#');
    more.classList.toggle('chosen',isCustom);
    if (isCustom) more.style.setProperty('--custom',color);
  }
  function take(color) {
    show(color);
    choose(color);
  }
  function open(isOpen) {
    if (panel.hidden !== isOpen) return;
    panel.hidden = !isOpen;
    more.setAttribute('aria-expanded',isOpen);
    toggled(isOpen);
    if (!isOpen) return;
    // The picker begins with the color in use. A ready one has a light and a dark value, and the picker takes the light one.
    const hex = chosen.startsWith('#') ? chosen : colors[chosen || 'Blue'].match(/#[0-9a-f]{6}/i)[0];
    picker.set(hex);
    take(hex);
  }
  element.addEventListener('change',({target}) => {
    if (target.name !== 'color') return;
    // A ready color closes the picker that it replaces.
    open(false);
    take(target.value);
  });
  // A dialog takes a press on any other button for its answer.
  element.addEventListener('click',event => {if (event.target.closest('button')) event.stopPropagation()});
  more.onclick = () => open(panel.hidden);
  return {element,show,open};
};
module.exports.css = `${require('color-picker/styles')}
/* In a very narrow place the row wraps, so each color stays wide enough for the pointer. */
.color-choices > .look-choices {grid-template-columns:repeat(auto-fit,minmax(24px,1fr))}
.color-choices {min-width:0;margin:0;padding:0;border:0}
.color-choices legend {margin-bottom:4px;padding:0}
.look-choices .custom-color span {background:var(--rainbow)}
.custom-color.chosen {background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
.look-choices .custom-color.chosen span {
  background:radial-gradient(circle,var(--custom) 4px,var(--composer) 4.5px 5.5px,transparent 6px),var(--rainbow);
}
`;
