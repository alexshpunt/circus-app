// How far a milestone or an epic is. What is done is dark, and what is in work is light.
exports.progressBar = ({tasks,parts,working = 0}) => {
  const [done,all] = tasks ?? parts,shareOf = count => all ? count / all * 100 : 0;
  return `<span class="work-bar" aria-hidden="true"><i style="width:${shareOf(done)}%"></i><i style="width:${shareOf(working)}%"></i></span>`;
};
