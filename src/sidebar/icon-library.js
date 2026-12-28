// The one library of color icons for chats and projects, in the groups of its panel.
// The pictures are in chat-icons.js and chat-emoji.js.
const iconGroups = {
  Animals:['Fox','Cat','Dog','Owl','Octopus','Panda','Bear','Frog','Penguin','Unicorn','Dragon','Lion','Tiger','Wolf','Monkey','Koala','Rabbit','Raccoon','Hedgehog','Turtle','Whale','Dolphin','Shark','Crab','Squid','Butterfly','Ladybug','Bee','Spider','Snail','Dinosaur','Parrot','Duck','Flamingo','Bat','Paw'],
  Characters:['Robot','Bot','Bright bot','Alien','Space invader','Ghost','Clown','Pumpkin','Skull','Astronaut','Detective','Teddy bear','Person','People','Team','Community'],
  Development:['Code block','Code','Database','Cloud','Cloud words','Globe','Safe globe','Laptop','Phone','Devices','Apps','Agents','Org','Molecule','Puzzle piece','Settings','Sliders','Wrench','Tools','Toolbox','Hammer','Shield','Checked shield','Lock','Key','Wi-Fi','Link multiple','Share','Number'],
  Work:['Briefcase','Calendar','Clock','Alarm clock','Hourglass','History','Clipboard','Clipboard task','Checkbox','Checkmark circle','Board','Form','Table','Poll','Bar chart','Line chart','Area chart','Pie chart','Chart multiple','Data trending','Gauge','Target','Building','Offices','Government','Building store','Vault','Coin multiple','Savings','Receipt','Certificate'],
  Documents:['Folder','Document folder','Document text','Book','Open book','Notebook','Library','News','Scroll','Drafts','Edit','Text style','Scan text','Search sparkle','Visual search'],
  Messages:['Chat','Comment','Mail','Send','Megaphone','Loud megaphone','Alert','Warning','Question','Contact card','Scan person','Headset','Mic','Place'],
  Creative:['Design ideas','Paint brush','Palette','Image','Camera','Video','Headphones','Guitar','Drum','Circus tent','Magic wand','Crystal ball','Joystick','Gamepad','Die'],
  Science:['Rocket','UFO','Satellite','Telescope','Microscope','Test tube','DNA','Magnet','Planet','Comet'],
  Nature:['Sun','Moon','Sunrise','Rainbow','Fire','Lightning','Snowflake','Volcano','Island','Beach','Cactus','Clover','Mushroom','Sunflower','Blossom','Fir','Plant'],
  Food:['Food','Coffee','Pizza','Hamburger','Doughnut','Cookie','Croissant','Ice cream','Bubble tea','Avocado','Lemon','Strawberry','Watermelon','Apple'],
  Things:['Star','Heart','Flag','Bookmark','Pin','Lightbulb','Bright idea','Home','Castle','Trophy','Medal','Ribbon','Ribbon star','Premium','Gem','Crown','Top hat','Graduation cap','Gift','Gift card','Package','Balloon','Party popper','Bomb','Shapes','Anchor','Sailboat','Airplane','Racing car','Compass','Sport','Football','Basketball']
};
const libraryIcons = new Map(Object.entries({...chatIconSources,...chatEmojiSources}).map(([name,svg]) =>
  [name,'data:image/svg+xml,'+encodeURIComponent(svg)]));
