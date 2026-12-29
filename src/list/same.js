// Compares values that went to Circus Core and came back. WebView2 gives each object with its keys in the order of the
// alphabet, so a comparison of plain JSON finds a difference in equal values. And half of an emoji, which stays when a text is
// cut in the middle of it, has no form in UTF-8. Core gets the sign for an unknown character there.
const ordered = value => {
  if (typeof value === 'string') return value.toWellFormed();
  if (Array.isArray(value)) return value.map(ordered);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key.toWellFormed(),ordered(value[key])]));
};
/** The same text for equal values, in whatever order their keys are. */
const textOf = value => JSON.stringify(ordered(value));

/** The value as Core can keep it. */
const forCore = value => value && ordered(value);

module.exports = {textOf,forCore,same:(one, other) => textOf(one) === textOf(other)};
