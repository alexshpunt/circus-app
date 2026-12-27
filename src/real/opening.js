// The clown runs on the ball in place of the conversation and the composer while the agent opens its session.
module.exports = function createOpening(main) {
  const view = document.createElement('div');
  view.id = 'opening';
  view.hidden = true;
  view.innerHTML = '<div class="circus-stage"></div><p role="status">Opening the session…</p>';
  main.append(view);
  require('circus-runner').mount(view.firstElementChild);
  return shown => {
    view.hidden = !shown;
    main.classList.toggle('opening',shown);
  };
};
