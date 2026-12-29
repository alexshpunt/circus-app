const {same} = require('list/same');

/** What the text has more than the text that both windows began from. */
function addedTo(text, base) {
  const most = Math.min(text.length,base.length);
  let start = 0,end = 0;
  while (start < most && text[start] === base[start]) start++;
  // Not from the middle of an emoji.
  if (/[\udc00-\udfff]/.test(text[start] ?? '') && /[\ud800-\udbff]/.test(text[start - 1] ?? '')) start--;
  while (end < most - start && text.at(-1 - end) === base.at(-1 - end)) end++;
  if (/[\udc00-\udfff]/.test(text.at(-end) ?? '') && end) end--;
  return text.slice(start,text.length - end).trim();
}

const isSame = (draft, base) => draft.text === base?.text && same(draft.quoted,base.quoted);

/**
 * Two windows changed the same draft: {text, rich, quoted}, or null without one. base: the draft that both began from.
 * No text is lost. Quotes stay as text, because it has them too. But where one window sent the draft or deleted it, only what the other one added stays.
 */
module.exports = function mergeDrafts({own,other,base}) {
  if (!own || !other) {
    const text = addedTo((own ?? other)?.text ?? '',base?.text ?? '');
    return text ? {text} : null;
  }
  // Only one window changed it.
  if (isSame(other,base)) return own;
  if (isSame(own,base)) return other;
  if (other.text.includes(own.text)) return other;
  if (own.text.includes(other.text)) return own;
  return {text:other.text + '\n\n' + own.text};
};
