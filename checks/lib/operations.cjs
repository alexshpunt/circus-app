// Each change of the sidebar must be in one of its operations. So the rows from the beginning with all operations after it
// are the rows of the tree at the end.
const assert = require('node:assert/strict');
const {load} = require('../load-modules.mjs');
const createRows = load('list/rows');

/** Begins again after a load of the page. A page without a sidebar has no operations. */
const followOperations = page => page.evaluate(() => {
  const {projects} = [...frames.keys()].find(frame => frame.projects) ?? {},operations = [];
  if (!projects) return;
  window.followed = {start:projects.rows(),operations,rows:projects.rows};
  projects.onOperation(operation => operations.push(operation));
});

async function checkOperations(page) {
  const followed = await page.evaluate(() => window.followed && {...followed,rows:followed.rows()});
  if (!followed) return;
  const {start,operations,rows} = followed;
  const list = createRows();
  list.compare(start);
  for (const {changes} of operations) list.apply(changes);
  assert.deepEqual(list.compare(rows),[],'a change is in no operation');
  assert.deepEqual(list.all().map(({id}) => id),rows.map(({id}) => id),'a removal is in no operation');
}
/** All windows that are still open. */
async function checkAllOperations(browser) {
  for (const page of browser.contexts().flatMap(context => context.pages())) await checkOperations(page);
}

module.exports = {followOperations,checkOperations,checkAllOperations};
