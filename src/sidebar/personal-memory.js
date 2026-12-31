// What the user chose about the memory of a project or a chat.
// Which projects can use the personal part of the memory. A project gives it to all projects inside it. Circus Core reads the
// field from the list, and here the user changes it.
const giverOf = project => [project,...ancestors(project)].find(place => place.personalMemory);

/** Whether the agent of a chat gets records with each message: 'on', 'off', or nothing for the choice in Settings. */
function chooseRecall(item, choice) {
  operation('Change the records of a chat');
  if (choice) item.recall = choice;
  else delete item.recall;
  // The card of the chat keeps the focus.
  render();
}

const personalMemory = {
  /** The project that gives it to this one: itself, one around it, or nothing. */
  giverOf,
  /** All projects in the order of the sidebar: [{id, name, project, depth, by}]. */
  all:() => descendants(state.root).filter(({type,parked}) => type === 'group' && !parked)
    .map(project => ({id:project.id,name:project.name,project,depth:ancestors(project).filter(({type}) => type === 'group').length,by:giverOf(project)})),
  allow(id, isOn) {
    const project = get(id);
    operation(isOn ? 'Permit the personal memory' : 'Close the personal memory');
    if (isOn) project.personalMemory = true;
    else delete project.personalMemory;
    // The switch is outside of the sidebar and keeps the focus.
    render();
  }
};
