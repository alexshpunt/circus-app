// The one library of color icons for chats and projects, in the groups of its panel. The drawings are in chat-icons.js.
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
/** The icon of a chat, or nothing when its name left the library. An image of the user is a data URL. */
const knownIcon = icon => libraryIcons.has(icon) || icon?.startsWith('data:') ? icon : undefined;
