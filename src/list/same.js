// Compares values that went to Circus Core and came back. WebView2 gives each object with its keys in the order of the
// alphabet, so a comparison of plain JSON finds a difference in equal values.
const ordered = value => {
  if (Array.isArray(value)) return value.map(ordered);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key,ordered(value[key])]));
};
/** The same text for equal values, in whatever order their keys are. */
const textOf = value => JSON.stringify(ordered(value));

module.exports = {textOf,same:(one, other) => textOf(one) === textOf(other)};
