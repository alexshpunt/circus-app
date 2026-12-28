const projectColors = {
  Slate: 'light-dark(#66697b,#c0becf)',
  Violet: 'light-dark(#7959b9,#bd9bf6)',
  Blue: 'light-dark(#3e72bc,#86b7fa)',
  Teal: 'light-dark(#208579,#6cd2bb)',
  Olive: 'light-dark(#728037,#b4c97a)',
  Amber: 'light-dark(#b37317,#f3c269)',
  Coral: 'light-dark(#c45936,#fc9c7d)',
  Rose: 'light-dark(#ba5076,#f096b0)'
};
const defaultAppearance = {icon:'Folder',color:'Blue',tint:false};
function projectAppearance({appearance}) {
  return {...defaultAppearance,...appearance};
}
/** icon: a name from project-icons.js, or the path of a line. */
function projectIcon({icon,color}) {
  const drawing = projectIcons[icon] ?? icon,style = `style="color:${projectColors[color]}"`;
  if (!Array.isArray(drawing)) return `<svg class="project-icon${icon === 'Code' ? '' : ' solid'}" ${style} viewBox="0 0 16 16" aria-hidden="true"><path d="${drawing}"/></svg>`;
  const [box,fill,outline] = drawing;
  return `<svg class="project-icon drawn" ${style} viewBox="${box}" aria-hidden="true"><path class="body" d="${fill}"/><path d="${outline}"/></svg>`;
}
function projectStyle({color,tint}) {
  return tint ? `style="--surface:color-mix(in srgb,${projectColors[color]} 14%,var(--sheet))"` : '';
}
function lookChoices(label, name, options, chosen, draw) {
  const inputs = Object.keys(options).map(value => `<label title="${value}">
    <input type="radio" name="${name}" value="${value}" aria-label="${value}" ${value === chosen ? 'checked' : ''}>
    ${draw(value)}</label>`);
  return `<fieldset><legend>${label}</legend><div class="look-choices">${inputs.join('')}</div></fieldset>`;
}
// A new project has all choices in one window. The menu of a project opens them one at a time.
const createIconPicker = require('icon-picker');
/** color(): the color of the project now. */
function projectIconPicker({icon,color,choose,toggled}) {
  const picker = createIconPicker({quick:Object.keys(lineIcons).slice(0,7),groups:projectIconGroups,choose,toggled,
    draw:icon => projectIcon({icon,color:color()})});
  picker.show(icon);
  return picker;
}
const colorChoices = ({color}) => lookChoices('Color','color',projectColors,color,
  name => `<span style="background:${projectColors[name]}"></span>`);
const tintChoice = ({tint}) => `<label><input id="tint" name="tint" type="checkbox" ${tint ? 'checked' : ''}>Tint project background</label>`;
function appearanceControls(project) {
  const look = projectAppearance(project);
  return `<div id="appearance"><div id="preview"></div><div id="icons"></div>${colorChoices(look)}${tintChoice(look)}</div>`;
}
function readAppearance() {
  return {custom:true,icon:$('[name=icon]:checked').value,color:$('[name=color]:checked').value,tint:$('#tint').checked};
}
function previewAppearance(project) {
  const nameInput = $('#new-name');
  const preview = $('#preview');
  // Stack the same translucent backgrounds under the preview as under the card.
  const layers = ancestors(project).reverse().filter(p => p.type === 'group').map(p => {
    const card = tree.querySelector(`[data-id="${p.id}"]`).closest('.project');
    const fill = view().getComputedStyle(card).backgroundColor;
    return `linear-gradient(${fill},${fill})`;
  });
  preview.classList.toggle('nested',layers.length > 0);
  preview.style.backgroundImage = layers.join(',');
  function update() {
    const appearance = readAppearance();
    const name = nameInput.value.trim() || 'New project';
    preview.innerHTML = `<div class="row group project" ${projectStyle(appearance)}>${projectIcon(appearance)}${text('name',name)}</div>`;
    for (const mark of dialog.querySelectorAll('.icon-picker label svg')) mark.style.color = projectColors[appearance.color];
  }
  const picker = projectIconPicker({icon:projectAppearance(project).icon,color:() => $('[name=color]:checked').value,choose:update});
  $('#icons').replaceWith(picker.element);
  $('#appearance').oninput = update;
  nameInput.oninput = update;
  update();
}
