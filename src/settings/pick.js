// The inside of a button that shows a choice (.settings-pick). The button is as wide as its longest value:
// it wastes no space, and it does not change its width with the choice.
const {chevron} = require('chevron');

/** now: the markup of the chosen value. values: the markup of each value of the menu. */
module.exports = (now, values) => `<span class="settings-value"><span>${now}</span><span aria-hidden="true">${values.map(value => `<span>${value}</span>`).join('')}</span></span>${chevron()}`;
