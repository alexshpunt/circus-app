// The plans of an agent, by their ID and in the order in which they came. Each message tells a whole plan, as steps or as Markdown.
const progressOf = require('plan/progress');

module.exports = function createPlans() {
  const plans = new Map();
  // The agent told about its plans, also when it has none any more.
  let isTold = false;
  return {
    /** [{planId, type: 'items', entries} or {planId, type: 'markdown', content}] */
    list:() => [...plans.values()],
    take({plan}) {
      isTold = true;
      const {type,entries,content} = plan,has = type === 'items' ? entries?.length : type === 'markdown' && content?.trim();
      // An agent without a message for the end of a plan sends it without steps.
      if (has) plans.set(plan.planId,plan);
      else plans.delete(plan.planId);
    },
    remove({planId}) {
      isTold = true;
      plans.delete(planId);
    },
    /** New work begins. Few agents remove a finished plan, and it would stand there for good. */
    dropFinished() {
      for (const [id,plan] of plans) if (plan.type === 'items' && progressOf(plan).isFinished) plans.delete(id);
    },
    /** The plans from before a replay, if the agent did not tell about plans in it. */
    keep(before) {
      if (!isTold) for (const plan of before.list()) plans.set(plan.planId,plan);
    }
  };
};
