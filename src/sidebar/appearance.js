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
const defaultAppearance = {icon:'Folder',color:''};
// Projects from before the color icons: the icons had other names, and a color without a tint was only for the icon.
const oldIconNames = {House:'Home',Layers:'Apps',Coffee:'Food',Rocket:'Planet'};
function projectAppearance({appearance}) {
  const {tint,...look} = {...defaultAppearance,...appearance},icon = oldIconNames[look.icon] ?? look.icon;
  return {...look,icon:libraryIcons.has(icon) ? icon : defaultAppearance.icon,color:tint === false ? '' : look.color};
}
// The color of a project is the color of its card. The icon keeps its own colors, as in a chat.
function projectIcon({icon}) {
  return `<img class="project-icon" draggable="false" alt="" src="${libraryIcons.get(icon)}">`;
}
function projectStyle({color}) {
  return color ? `style="--surface:color-mix(in srgb,${projectColors[color]} 14%,var(--sheet))"` : '';
}
function lookChoices(label, name, options, chosen, draw) {
  const inputs = Object.keys(options).map(value => `<label title="${value || 'No color'}">
    <input type="radio" name="${name}" value="${value}" aria-label="${value || 'No color'}" ${value === chosen ? 'checked' : ''}>
    ${draw(value)}</label>`);
  return `<fieldset class="${name}-choices"><legend>${label}</legend><div class="look-choices">${inputs.join('')}</div></fieldset>`;
}
// A new project has all choices in one window. The menu of a project opens them one at a time.
const createIconPicker = require('icon-picker');
const quickProjectIcons = ['Folder','Briefcase','Code block','Megaphone','Home','Star','Lightbulb'];
function projectIconPicker({icon,choose,toggled}) {
  const picker = createIconPicker({quick:quickProjectIcons,groups:iconGroups,choose,toggled,draw:icon => projectIcon({icon})});
  picker.show(icon);
  return picker;
}
const colorChoices = ({color}) => lookChoices('Color','color',{'':'',...projectColors},color,
  name => name ? `<span style="background:${projectColors[name]}"></span>` : '<span class="look-none"></span>');
function appearanceControls(project) {
  const look = projectAppearance(project);
  return `<div id="appearance"><div id="preview"></div><div id="icons"></div>${colorChoices(look)}</div>`;
}
function readAppearance() {
  return {custom:true,icon:$('[name=icon]:checked').value,color:$('[name=color]:checked').value};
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
  }
  const picker = projectIconPicker({icon:projectAppearance(project).icon,choose:update});
  $('#icons').replaceWith(picker.element);
  $('#appearance').oninput = update;
  nameInput.oninput = update;
  update();
}
