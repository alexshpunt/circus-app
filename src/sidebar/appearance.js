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
// A color is a name from projectColors or '#rrggbb', for a chat too.
const colorValue = color => color ? projectColors[color] ?? color : '';
const projectSurface = ({color}) => color ? `color-mix(in srgb,${colorValue(color)} 14%,var(--sheet))` : '';
function projectStyle(look) {
  return look.color ? `style="--surface:${projectSurface(look)}"` : '';
}
// A new project has all choices in one window. The menu of a project opens them one at a time.
const createIconPicker = require('icon-picker');
const quickProjectIcons = ['Folder','Briefcase','Code block','Megaphone','Home','Star','Lightbulb'];
function projectIconPicker({icon,choose,toggled}) {
  const picker = createIconPicker({quick:quickProjectIcons,library:iconLibrary,choose,toggled});
  picker.show(icon);
  return picker;
}
const createColorChoice = require('color-choice');
function projectColorChoice({color,choose,toggled}) {
  const choice = createColorChoice({colors:projectColors,choose,toggled});
  choice.show(color);
  return choice;
}
const appearanceControls = () => '<div id="appearance"><div id="preview"></div><div id="icons"></div><div id="colors"></div></div>';
/** Fills the controls of a new project. Returns a function that tells what the user chose. */
function previewAppearance(project) {
  let look = {...projectAppearance(project),custom:true};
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
    const name = nameInput.value.trim() || 'New project';
    preview.innerHTML = `<div class="row group project" ${projectStyle(look)}>${projectIcon(look)}${text('name',name)}</div>`;
  }
  function change(part) {
    look = {...look,...part};
    update();
  }
  // Only one of the two panels is open, so the window does not grow too high.
  const icons = projectIconPicker({icon:look.icon,choose:icon => change({icon}),toggled:open => {if (open) colors.open(false)}});
  const colors = projectColorChoice({color:look.color,choose:color => change({color}),toggled:open => {if (open) icons.open(false)}});
  $('#icons').replaceWith(icons.element);
  $('#colors').replaceWith(colors.element);
  nameInput.oninput = update;
  update();
  return () => look;
}
