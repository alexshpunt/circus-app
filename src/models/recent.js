// The last models that the user chose for each agent. All windows of the app read the same list.
const KEY = 'circus.recent-models';
// The menu shows fewer. The others wait for an agent that has them, such as the one of another machine.
const MOST = 20;

function known() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}
module.exports = {
  /** The keys of these models that the user chose, the newest first. offered: the models that the agent has now. */
  recent:(agent, offered) => (known()[agent] ?? []).filter(key => offered.some(model => model.key === key)),
  use(agent, key) {
    const all = known();
    all[agent] = [key,...(all[agent] ?? []).filter(other => other !== key)].slice(0,MOST);
    // A full storage must not stop the choice.
    try { localStorage.setItem(KEY,JSON.stringify(all)); }
    catch (error) { console.error('The last models were not stored:',error); }
  }
};
