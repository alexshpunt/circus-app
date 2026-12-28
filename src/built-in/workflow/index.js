// Settings → Workflow: the profiles that agents choose from when they start a helper.
const createPage = require('./page');

module.exports = function startWorkflow(circus) {
  circus.addStyles(require('./styles'));
  circus.addSettings(createPage(circus));
};
