// The chat header and the sidebar show the same icon and color.
// A chat keeps its harness mark and a neutral card until the user picks its own.
// The icon is a name from icon-library.js, or an uploaded image as a data URL.
// The color is a project color name or '#rrggbb'.
function chatIcon({appearance,harness,clown,view}) {
  const icon = knownIcon(appearance?.icon);
  if (clown) return clownFaces.iconHtml(harness,libraryIcons.get(icon) ?? icon,appearance?.color,libraryMark(icon));
  // A tab without an agent has the icon of its view. An extension can name one that this set does not have.
  if (!icon && view) return `<i class="library-icon harness">${actionIcon(view.icon) ?? actionIcon('window')}</i>`;
  if (!icon) return harnessIcon(harness);
  return libraryMark(icon,'harness') ?? `<img class="harness" draggable="false" alt="" src="${esc(icon)}">`;
}
// Lay the color over the card and the chat header, so every state keeps its own background.
function chatTint(color) {
  if (!color) return '';
  const tint = `color-mix(in srgb,${colorValue(color)} 12%,transparent)`;
  return `linear-gradient(${tint},${tint})`;
}
// The top of the chat is the white of the paper with 2% of the color of the chat.
// Computed from a pure white, every color looked bluish next to the cream around it.
function chatPaper(color) {
  if (!color) return '';
  const hex = colorValue(color).match(/#\w{6}/)[0]; // The first one is for Paper.
  const channels = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16));
  const top = Math.max(...channels), range = top - Math.min(...channels) || 1;
  return `rgb(${[255,253,249].map((white,i) => Math.round(white*(1 - .02*(top - channels[i])/range))).join(' ')})`;
}
function chatFill({appearance}) {
  return appearance?.color ? `--local-tint:${colorValue(appearance.color)};background-image:var(--chat-layer,${chatTint(appearance.color)})` : '';
}
const quickChatIcons = ['Star','Planet','Code block','Megaphone','Home','Food','Lightbulb','Heart'];
// The header of a chat edits its own icon and color. Colors stay valid in every document.
const lookOf = item => ({
  quick:quickChatIcons,
  library:iconLibrary,
  colors:projectColors,
  get:() => ({...item.appearance,icon:knownIcon(item.appearance?.icon)}),
  set({icon,color}) {
    operation('Change look');
    const redraw = icon !== item.appearance?.icon;
    if (icon || color) item.appearance = {icon,color};
    else delete item.appearance;
    workspace.paint();
    const row = tree.querySelector(`.row[data-id="${item.id}"]`);
    if (!row) return;
    row.style.setProperty('--local-tint',colorValue(color));
    row.style.backgroundImage = color ? `var(--chat-layer,${chatTint(color)})` : '';
    if (row.parentElement.matches('.owner')) row.parentElement.style.setProperty('--local-tint',colorValue(color));
    if (redraw) row.querySelector('.harness').outerHTML = chatIcon(item);
  },
  tint:chatTint,
  paper:chatPaper,
  // The main button of the composer sets its own lightness.
  accent:colorValue,
  draw:icon => chatIcon({appearance:{icon},harness:item.harness,view:item.view})
});
