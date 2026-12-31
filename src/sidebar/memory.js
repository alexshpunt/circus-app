// What the memory needs from the list: the projects, and the choice of the user for one chat.

/** Whether the agent of a chat gets records with each message: 'on', 'off', or nothing for the choice in Settings. */
function chooseRecall(item, choice) {
  operation('Change the records of a chat');
  if (choice) item.recall = choice;
  else delete item.recall;
  // The card of the chat keeps the focus.
  render();
}

/** All projects in the order of the sidebar. */
const allProjects = () => descendants(state.root).filter(({type,parked}) => type === 'group' && !parked);
