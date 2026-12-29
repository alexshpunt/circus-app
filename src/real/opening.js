// The clown stands in place of the conversation and the composer while the agent opens its session.
// cancel: what the button below it does. Without it the wait has no button.
module.exports = function createOpening(main) {
  const wait = require('clown-wait')('opening');
  main.append(wait.view);
  return (shown, cancel) => {
    // The wait writes into its last element, so the button joins after that.
    wait.view.querySelector('button')?.remove();
    if (shown) wait.show('Opening the session…');
    else wait.hide();
    if (shown && cancel) wait.view.append(Object.assign(document.createElement('button'),{className:'minibtn',textContent:'Cancel',title:'Back to the new chat (Esc)',onclick:cancel}));
    main.classList.toggle('opening',shown);
  };
};
