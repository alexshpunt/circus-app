// Blocks of an own type in the text of the agent, such as ```question. An extension draws them in place. Without the
// extension they are ordinary code blocks.
const escape = text => text.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
const END_OF_BLOCK = /^\s*(`{3,}|~{3,})\s*$/;

/** Whether the agent has written the end of this code block. */
function isClosed({map:[from,to]}, source) {
  return to - from > 1 && END_OF_BLOCK.test(source.split('\n')[to-1]);
}

/** fail(own, error): an extension could not draw its block. */
module.exports = function createBlocks({fail}) {
  const drawers = new Map(),shown = new WeakMap();
  return {
    /** Changes with the types that extensions draw. */
    types:() => [...drawers.keys()].join(),
    add(own, language, draw) {
      if (drawers.has(language)) throw new Error(`Another extension already draws blocks of the type "${language}".`);
      drawers.set(language,{own,draw});
    },
    /** Returns whether there was something to remove. */
    remove(own) {
      const languages = [...drawers].filter(([,drawer]) => drawer.own === own).map(([language]) => language);
      for (const language of languages) drawers.delete(language);
      return languages.length > 0;
    },
    /** The Markdown engine calls it for each code block of an answer. html: the ordinary code block. */
    markup(token, source, html) {
      const {info,map,content} = token,[language,...words] = info.trim().split(/\s+/);
      if (!drawers.has(language)) return html;
      const data = {language,info:words.join(' '),source:content.trimEnd(),before:source.split('\n').slice(0,map[0]).join('\n')};
      return `<div class="reply-block" ${isClosed(token,source) ? '' : 'data-open '}${Object.entries(data).map(([key,value]) => `data-${key}="${escape(value)}"`).join(' ')}></div>`;
    },
    /** reply: the next message of the user, or undefined. A block draws again only when it changes. */
    paint(root, {reply,isRunning}) {
      for (const box of root.querySelectorAll('.reply-block')) {
        const {language,info,source,before,open} = box.dataset,drawer = drawers.get(language);
        // The agent still writes this block.
        if (!drawer || open !== undefined && isRunning) continue;
        if (shown.has(box) && shown.get(box) === reply) continue;
        shown.set(box,reply);
        try { drawer.draw(box,{info,source,before,reply}); } catch (error) { fail(drawer.own,error); }
      }
    }
  };
};
module.exports.isClosed = isClosed;
