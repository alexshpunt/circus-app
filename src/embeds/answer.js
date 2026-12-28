// A text of the agent outside of the chat, such as the message above a question. It is drawn as an answer in the chat is:
// the same Markdown and HTML, files and pages in place, blocks of extensions, and links to files with their menu.
const startFileLinks = require('links/files');
const {setPlace} = require('links/where');

/**
 * render: the Markdown of an answer. blocks(): the blocks of extensions, see extensions/blocks.js.
 * filesOf(place): {find(name), openWith} for the files of a chat, by default of this one.
 */
module.exports = function createAnswers({render,embeds,blocks,toast,filesOf}) {
  /**
   * place: {machine, folder} of the files, when it is another chat. open({path, line}): shows a file that a link names, with
   * its path in the folder of the chat. Without it the links do what they do around the text.
   */
  return function drawAnswer(text,{place,open} = {}) {
    const box = Object.assign(document.createElement('div'),{className:'md response',innerHTML:render(text)});
    const show = ({path,project,line}) => open({path:project && path.startsWith(project + '/') ? path.slice(project.length + 1) : path,line});
    async function openNamed(name) {
      try {
        const found = await filesOf(place).find(name);
        if (found) show(found);
        else toast(`No file ${name}`);
      } catch (error) {
        toast(error.message);
      }
    }
    if (open) startFileLinks({boxes:[box],toast,open:show,find:name => filesOf(place).find(name),openWith:{
      menu:(...request) => filesOf(place).openWith.menu(...request),openChosen:(...request) => filesOf(place).openWith.openChosen(...request)
    }});
    if (place) setPlace(box,() => place);
    blocks()?.paint(box,{isRunning:false});
    embeds.paint(box,{place,openFile:open && openNamed});
    return box;
  };
};
