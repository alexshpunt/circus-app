// What the agent showed and named in its answers, for the tab Resources.
const {findBlocks,parseQuestion,ownPath} = require('./text');

module.exports = function createFound({kit,chat}) {
  // {id of an answer: {text, things}}. A long chat has thousands of answers, and few of them change.
  const read = new Map();

  function thingsIn(text) {
    const asked = findBlocks(text).map(({source}) => parseQuestion(source))
      .flatMap(({prompt,options,files}) => [prompt,...options.map(({label}) => label),...files.map(path => `![](<${path}>)`)]);
    return [text,...asked].flatMap(kit.named).map(thing => {
      if (thing.kind === 'link') return {...thing,id:'link ' + thing.url};
      const path = ownPath(thing.path,chat.folder);
      return {...thing,path,id:thing.kind === 'quote' ? `quote ${path}:${thing.line}-${thing.last}` : 'file ' + path};
    });
  }
  /** answers: [{id, text}] in their order. Returns each thing once, where the agent named it last: [{id, answer, kind, …}], the newest first. */
  return function find(answers) {
    const found = new Map();
    for (const {id,text} of answers.toReversed()) {
      if (read.get(id)?.text !== text) read.set(id,{text,things:thingsIn(text)});
      for (const thing of read.get(id).things) if (!found.has(thing.id)) found.set(thing.id,{...thing,answer:id});
    }
    return [...found.values()];
  };
};
