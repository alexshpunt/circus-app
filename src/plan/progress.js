// How far the plan of an agent is. The reader and the row ask here, so both mean the same with a finished plan.
const OVER = ['completed','cancelled'];

/** {total, done, current, isFinished} of a plan with steps. current: the step that runs, or the next one. */
module.exports = function progressOf({entries}) {
  const current = entries.find(({status}) => status === 'in_progress') ?? entries.find(({status}) => !OVER.includes(status));
  return {total:entries.length,done:entries.filter(({status}) => status === 'completed').length,current,isFinished:!current};
};
