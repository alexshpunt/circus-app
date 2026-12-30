// Who pays for a chat of Claude Code. Its usage_update has the cost, and only auth/status has the account. So the page
// asks while the user looks at the cost, and again after each reply, because the user can change the account.
const PAYS = {account:true,api_key:false};

/**
 * ask: sends auth/status to the agent. changed: the answer is another one.
 * Returns now(spent, isShown): spent from real/spending, with subscription if the agent says it.
 */
module.exports = function createPayer({ask,changed}) {
  let asked,subscription;
  async function load(cost) {
    asked = cost;
    const before = subscription;
    try {
      const {accounts} = await ask();
      // The label can have the address of the user, so nothing keeps the rest of the answer.
      subscription = PAYS[accounts?.find(({active}) => active)?._meta?.claudeCode?.kind];
    } catch {
      // The agent does not know the question, or it is gone.
      subscription = undefined;
    }
    if (subscription !== before) changed();
  }
  return function now(spent, isShown) {
    // The reader makes a new object for each cost that the agent tells.
    if (isShown && spent?.cost && spent.cost !== asked) load(spent.cost);
    return spent && {...spent,subscription:spent.subscription ?? subscription};
  };
};
