// What extensions can do with a text that the user selected, as buttons of the popup over the selection.
const actions = [];

module.exports = {
  /** action: {name, icon, run(words)}. icon: markup. Returns the way back. */
  add(action) {
    actions.push(action);
    return () => {
      const at = actions.indexOf(action);
      if (at >= 0) actions.splice(at,1);
    };
  },
  list:() => [...actions]
};
