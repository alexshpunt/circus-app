// The switch of a project for the memory, the history and the copies of all agents. Circus Core reads it from the list and
// decides who can read what (list/access.rs of the host). This window shows everything, because it belongs to the user.
const PRIVATE_NOTE = 'Agents outside this project cannot read its chats and its memory with circus, and Linear gets no copy of its tasks. What is in Linear already stays there. ' +
  'It is a rule for circus and not a wall: an agent with a shell can still open the files.\n\n' +
  'The model that chooses memories still gets each message that you write in this project, with the summaries of up to 100 records.';

function privateRow(project) {
  const around = ancestors(project).find(place => place.private);
  return {name:'Private',value:around || project.private ? 'On' : 'Off',icon:actionIcon('lock'),off:!!around,
    title:around ? `${around.name} is private, and so is everything in it.\n\n${PRIVATE_NOTE}` : PRIVATE_NOTE,
    run:() => setPrivate(project,!project.private)};
}
function setPrivate(project, isPrivate) {
  operation(isPrivate ? 'Make private' : 'Make not private');
  if (isPrivate) project.private = true;
  else delete project.private;
  render(project);
  chat()?.demo?.toast(isPrivate ? `Agents outside ${project.name} cannot read it` : `${project.name} is not private any more`);
}
