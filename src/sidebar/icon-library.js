// The one library of icons for chats and projects, in the groups of its panel. The color drawings are in chat-icons.js.
const iconGroups = {
  Development:['Code block','Code','Database','Cloud','Cloud words','Globe','Safe globe','Wi-Fi','Laptop','Phone','Devices','Apps','Agents','Bot','Bright bot','Org','Molecule','Puzzle piece','Settings','Sliders','Wrench','Tools','Toolbox','Shield','Checked shield','Lock','Link multiple','Share','Number'],
  Work:['Briefcase','Calendar','Clock','Alarm clock','History','Clipboard','Clipboard task','Checkbox','Checkmark circle','Board','Form','Table','Poll','Bar chart','Line chart','Area chart','Pie chart','Chart multiple','Data trending','Gauge','Building','Offices','Government','Building store','Vault','Coin multiple','Savings','Receipt','Certificate'],
  Documents:['Folder','Document folder','Document text','Book','Open book','Notebook','Library','News','Drafts','Edit','Text style','Scan text','Search sparkle','Visual search'],
  People:['Person','People','Team','Community','Contact card','Scan person'],
  Messages:['Chat','Comment','Mail','Send','Megaphone','Loud megaphone','Alert','Warning','Question','Headset','Mic','Place'],
  Creative:['Design ideas','Paint brush','Shapes','Image','Camera','Video','Headphones'],
  Things:['Star','Heart','Flag','Bookmark','Pin','Lightbulb','Bright idea','Home','Food','Planet','Sunrise','Beach','Paw','Sport','Trophy','Medal','Ribbon','Ribbon star','Premium','Gift','Gift card']
};
const libraryIcons = new Map(Object.entries(chatIconSources).map(([name,svg]) =>
  [name,'data:image/svg+xml,'+encodeURIComponent(svg)]));
// The room of an icon in the sheet. The gap keeps the next one out of sight when the window has a zoom such as 110%.
const SHEET_STEP = 20;
const sheetIcons = Object.keys(chatIconSources);
/** All icons in one row of one SVG, 16 px high. The gradients of each icon have IDs of their own. */
const iconSheet = () => `<svg xmlns="http://www.w3.org/2000/svg" width="${sheetIcons.length * SHEET_STEP}" height="16" fill="none">${sheetIcons.map((name,at) =>
  chatIconSources[name].replace('<svg ',`<svg x="${at * SHEET_STEP}" `).replace(/ id="/g,`$&i${at}-`).replace(/url\(#/g,`$&i${at}-`)).join('')}</svg>`;
let sheetUrl;
/**
 * An icon in the panel of all icons: its part of the sheet. For the browser an image of an SVG is a document of its own,
 * so the first look at 118 images took 130 ms. As parts of the page, their 2,000 elements took 35 ms at each look.
 */
function iconDrawing(name) {
  if (!libraryIcons.has(name)) return;
  sheetUrl ??= URL.createObjectURL(new Blob([iconSheet()],{type:'image/svg+xml'}));
  const slice = {offset:sheetIcons.indexOf(name) * SHEET_STEP,width:sheetIcons.length * SHEET_STEP,svg:chatIconSources[name]};
  return `<i class="library-icon">${require('action-icons').library(name,sheetUrl,'',slice)}</i>`;
}
/** A single icon outside the picker does not need the sheet. */
function libraryMark(name,kind) {
  return require('action-icons').library(name,libraryIcons.get(name),kind,{svg:chatIconSources[name]});
}
/** What the choice of an icon needs, see ../icon-picker.js. */
const iconLibrary = {groups:iconGroups,find:findIcons,draw:iconDrawing};
/** The icon of a chat, or nothing when its name left the library. An image of the user is a data URL. */
const knownIcon = icon => libraryIcons.has(icon) || icon?.startsWith('data:') ? icon : undefined;
