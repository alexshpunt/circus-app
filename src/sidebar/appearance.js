// A theme can have shades of its own for the dark, see Paper in kit.css.
const projectColors = {
  Slate: 'light-dark(#66697b,var(--tone-slate,#c0becf))',
  Violet: 'light-dark(#7959b9,var(--tone-violet,#bd9bf6))',
  Blue: 'light-dark(#3e72bc,var(--tone-blue,#86b7fa))',
  Teal: 'light-dark(#208579,var(--tone-teal,#6cd2bb))',
  Olive: 'light-dark(#728037,var(--tone-olive,#b4c97a))',
  Amber: 'light-dark(#b37317,var(--tone-amber,#f3c269))',
  Coral: 'light-dark(#c45936,var(--tone-coral,#fc9c7d))',
  Rose: 'light-dark(#ba5076,var(--tone-rose,#f096b0))'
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
  return libraryMark(icon,'project-icon');
}
// A color is a name from projectColors or '#rrggbb', for a chat too.
const colorValue = color => color ? projectColors[color] ?? color : '';
function projectStyle(look) {
  return look.color ? `style="--local-tint:${colorValue(look.color)}"` : '';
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
const appearanceControls = () => '<div id="appearance"><div id="icons"></div><div id="colors"></div></div>';
/** Fills the controls of a new project. Returns a function that tells what the user chose. */
function chooseAppearance() {
  const look = {...defaultAppearance,custom:true};
  // Only one of the two panels is open, so the window does not grow too high.
  const icons = projectIconPicker({icon:look.icon,choose:icon => {look.icon = icon},toggled:open => {if (open) colors.open(false)}});
  const colors = projectColorChoice({color:look.color,choose:color => {look.color = color},toggled:open => {if (open) icons.open(false)}});
  $('#icons').replaceWith(icons.element);
  $('#colors').replaceWith(colors.element);
  return () => look;
}
