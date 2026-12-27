// The Git branch that is checked out in the folder of the chat. Any program can change it at any time, and nothing
// tells the window, so the window looks again while the user sees the chat.

/**
 * folder: where the agent works now. ask: asks the machine for the branch there, or null without one.
 * isShown: the user can see the chat. changed: the line below the composer needs another branch.
 */
module.exports = function createBranch({folder,ask,isShown,changed}) {
  let branch,place,looking;

  async function look() {
    if (looking || !isShown()) return;
    looking = true;
    const asked = folder(),answer = await ask().catch(() => undefined);
    looking = false;
    // The agent moved meanwhile.
    if (asked !== folder()) return look();
    // The machine does not answer now. The branch is most likely the same.
    if (answer === undefined || asked === place && answer === branch) return;
    [place,branch] = [asked,answer];
    changed();
  }
  return {look,current:() => place === folder() ? branch : undefined};
};
