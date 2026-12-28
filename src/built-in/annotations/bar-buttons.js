// The buttons of the comments in the bar of a view: the choice of an element, and the number that opens the list.
module.exports = composerIcon => ({
  inspect:`<button class="inspect" aria-pressed="false" aria-label="Select element" title="Select an element to annotate (Esc to cancel)">${composerIcon('select')}<span class="inspect-name">Select element</span></button>`,
  counter:`<button class="review-count" aria-expanded="false" title="Annotations">${composerIcon('prompt')}<span></span></button>`
});
