// The browser of the checks. It starts only on a machine that is marked for the checks.
require('./machine.cjs');
module.exports = require('playwright-core');
