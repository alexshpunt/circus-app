// How far a milestone or an epic is. What is done is dark, and what is in work is light.
exports.progressBar = ({tasks,parts,working = 0}) => {
  const [done,all] = tasks ?? parts,shareOf = count => all ? count / all * 100 : 0;
  return `<span class="work-bar" aria-hidden="true"><i style="width:${shareOf(done)}%"></i><i style="width:${shareOf(working)}%"></i></span>`;
};

/**
 * The same in a row: an icon that tells what the bar counts, the bar and the number. icon(name) as HTML. An epic counts its tasks,
 * and a task the steps of its to-do. Each part has its place, also when another one is not there.
 */
exports.progressCell = (counts, icon, isEpic) => {
  if (!counts) return '<span class="task-progress"></span>';
  const count = counts.join(' of ');
  return `<span class="task-progress" title="${count} ${isEpic ? 'tasks' : 'steps'} done">${icon(isEpic ? 'epic' : 'todo')}${exports.progressBar({parts:counts})}<span>${count}</span></span>`;
};
