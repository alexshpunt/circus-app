// The prompts that an agent expects from the user next, as texts for the message field.
const words = text => text.replace(/[\[\]\\]/g,'\\$&');
// Circus asks for no other content. Without a part the prompt would say something else, so such a prompt is left out.
const TEXTS = {
  text:({text}) => text,
  resource_link:({uri,name,title}) => `[${words(title || name || uri)}](<${uri}>)`
};

/** The texts in the order of the agent. An empty list takes the suggestions back. */
module.exports = ({suggestions}) => suggestions.flatMap(({prompt}) => {
  if (!prompt.every(({type}) => TEXTS[type])) return [];
  const text = prompt.map(part => TEXTS[part.type](part)).join('').trim();
  return text ? [text] : [];
});
