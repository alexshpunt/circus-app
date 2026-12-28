// The comments and drawings of the user on all that Circus shows. A content says how its places work, see contents/index.js in
// the core. This extension has the rest: the window, the list, the pen, the choice of a place and the text for the agent.
module.exports = circus => circus.addAnnotator(core => {
  Object.assign(require('./core'),core);
  circus.addStyles(require('./drawing-styles') + require('./styles'));
  return require('./chat')();
});
