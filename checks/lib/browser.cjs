// The browser of the checks. It starts only on a machine that is marked for the checks.
require('./machine.cjs');
require('./large-frames.cjs');
module.exports = require('playwright-core');
