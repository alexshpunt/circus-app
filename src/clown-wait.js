// The clown runs on the ball while the agent is on its way, and a line says what the user waits for.
// Styles: .clown-wait in chat.css.
module.exports = function createClownWait(id) {
  const view = document.createElement('div');
  view.id = id;
  view.className = 'clown-wait';
  view.hidden = true;
  view.innerHTML = '<div class="circus-stage"></div><p role="status"></p>';
  require('circus-runner').mount(view.firstElementChild);
  return {
    view,
    show(text) {
      view.lastElementChild.textContent = text;
      view.hidden = false;
    },
    hide() { view.hidden = true; }
  };
};
