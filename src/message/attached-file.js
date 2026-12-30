// A file that an agent does not take as content of a message. Circus keeps it on the machine of the agent and names it in a
// line of its own. Any agent can open this path, and the half of an agent can put the frames of a film in its place.
const LINE = /^<attached-file path="([^"<>\n]+)" type="([^"<>\n]*)"\/>$/gm;
const {nameOf} = require('links/names');
const FOLDER = '/circus/attachments/';
const DRAWN = new RegExp(`!\\[[^\\]\\n]*\\]\\(<([^>\\n]*${FOLDER}[^>\\n]*)>\\)`,'g');
const write = ({path,type}) => `<attached-file path="${path}" type="${type}"/>`;

module.exports = {
  write,
  /** The lines for the agent in the place of the files that the chat draws. typeOf(path): the type of a file. */
  toLines:(text,typeOf) => text.replace(DRAWN,(drawn,path) => write({path,type:typeOf(path)})),
  /** Puts the text of draw(path) in the place of each line. */
  replaceLines:(text,draw) => text.replace(LINE,(line,path) => draw(path)),
  /** The file in the text of a message, as the chat draws it. */
  place:path => `![${nameOf(path)}](<${path}>)`,
  isPlace:address => address.includes(FOLDER),
  withoutPlaces:text => text.replace(DRAWN,'')
};
