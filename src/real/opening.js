// The clown stands in place of the conversation and the composer while the agent opens its session.
module.exports = function createOpening(main) {
  const wait = require('clown-wait')('opening');
  main.append(wait.view);
  return shown => {
    if (shown) wait.show('Opening the session…');
    else wait.hide();
    main.classList.toggle('opening',shown);
  };
};
