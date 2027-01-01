// The page of a tab of the tree without an agent: only the side panel, over the whole view, see sidebar/tab-rows.js.
const item = window.frameElement?.topic;
// These views show the work of the agent of a chat.
const OF_AN_AGENT = ['History','Changes','Resources','Routines'];
/** Nothing on the page of a chat. */
module.exports = item?.view ? {
  item,
  hides:name => OF_AN_AGENT.includes(name),
  // The tree comes after the page, and it has the name already then.
  tell:view => window.demo?.projects?.showsView(item,view)
} : undefined;
