// Settings → Web search: who searches the web for the agents of this computer, and the keys. The core has the commands and
// keeps the keys, see `circus search-services`.
const createPage = require('./page');

module.exports = function startWebSearch(circus) {
  const {kit} = circus,run = circus.chat.isDemo ? require('./samples') : circus.command;
  circus.addStyles(require('./styles'));
  circus.addSettings(createPage({kit,run:(...words) => run(['search-services',...words])}));
};
