// The chat header and the sidebar show the same icon and color.
// A chat keeps its harness mark and a neutral card until the user picks its own.
// The icon is a name from chat-icons.js or chat-emoji.js, or an uploaded image as a data URL.
// The color is a project color name or '#rrggbb'.
const chatIcons = new Map(Object.entries({...chatIconSources,...chatEmojiSources}).map(([name,svg]) =>
  [name,'data:image/svg+xml,'+encodeURIComponent(svg)]));
function chatIcon({appearance,harness}) {
  const icon = appearance?.icon;
  if (!icon) return harnessIcon(harness);
  return `<img class="harness" draggable="false" alt="" src="${chatIcons.get(icon) ?? icon}">`;
}
// Lay the color over the card and the chat header, so every state keeps its own background.
function chatTint(color) {
  if (!color) return '';
  const tint = `color-mix(in srgb,${projectColors[color] ?? color} 12%,transparent)`;
  return `linear-gradient(${tint},${tint})`;
}
// The top of the chat is the white of the paper with 2% of the color of the chat.
// Computed from a pure white, every color looked bluish next to the cream around it.
function chatPaper(color) {
  if (!color) return '';
  const hex = (projectColors[color] ?? color).match(/#\w{6}/)[0]; // The first one is for Paper.
  const channels = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16));
  const top = Math.max(...channels), range = top - Math.min(...channels) || 1;
  return `rgb(${[255,253,249].map((white,i) => Math.round(white*(1 - .02*(top - channels[i])/range))).join(' ')})`;
}
// The main button of the composer sets its own lightness.
function chatAccent(color) {
  return color ? projectColors[color] ?? color : '';
}
function chatFill({appearance}) {
  return appearance?.color ? `background-image:${chatTint(appearance.color)}` : '';
}
const quickChatIcons = ['Star','Planet','Code block','Megaphone','Home','Food','Lightbulb','Heart'];
// The header of a chat edits its own icon and color. Colors stay valid in every document.
const lookOf = item => ({
  quick:quickChatIcons,
  groups:chatIconGroups,
  colors:projectColors,
  get:() => item.appearance ?? {},
  set({icon,color}) {
    const redraw = icon !== item.appearance?.icon;
    if (icon || color) item.appearance = {icon,color};
    else delete item.appearance;
    workspace.paint();
    const row = tree.querySelector(`.row[data-id="${item.id}"]`);
    if (!row) return;
    // The row of a folded chat also keeps the room for its helpers.
    row.style.backgroundImage = item.appearance?.color ? chatTint(item.appearance.color) : '';
    if (redraw) row.querySelector('.harness').outerHTML = chatIcon(item);
  },
  tint:chatTint,
  paper:chatPaper,
  accent:chatAccent,
  draw:icon => chatIcon({appearance:{icon},harness:item.harness})
});
