// The bar of a web page in the side panel. Settings → Extensions shows it next to the switch.
const {bar} = require('./bar');

module.exports = ({show,textIcon}) => show(`<section class="browser review-frame" style="height:auto"><div class="review-head">${bar(textIcon,'')}</div></section>`,require('./styles'));
