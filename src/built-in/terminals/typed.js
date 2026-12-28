// The terminals that the user typed in since the last message. The next message tells the agent, because it expects to
// be the only one who types there. What the user typed stays between the user and the program: it can be a password.
const {nameOf} = require('./text');

/** Returns {has(id), add(terminal)}. */
module.exports = function createTyped({draft,addMessagePart}) {
  // Kept with the draft of the message: {id, name}.
  // The agent does not hear of the terminals of the user.
  const known = () => draft.get() ?? [],has = id => known().some(one => one.id === id);
  const part = addMessagePart({
    rides:true,
    has:() => known().length > 0,
    take() {
      const names = known().map(({id,name}) => `"${name}" (${id})`);
      draft.set([]);
      return {text:`I typed in your ${names.length === 1 ? 'terminal' : 'terminals'} ${names.join(', ')}. Read the output before you go on there.`};
    }
  });
  return {
    has,
    add(terminal) {
      if (terminal.isOwn || has(terminal.id)) return;
      draft.set([...known(),{id:terminal.id,name:nameOf(terminal)}]);
      part.update();
    }
  };
};
