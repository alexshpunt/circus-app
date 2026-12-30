// What an agent tells about the tokens and the cost of its whole chat, from its usage_update.
// The page never adds up token_usage: it hears only the calls since it opened, so the sum would be too small.
// Circus Core tells here if a subscription pays for the model of the chat. Without the field nobody knows.
const SUBSCRIPTION = 'app.circus/subscription';

// A field that is not there did not change, and null clears it.
const patch = (before, value, read) => value === undefined ? before : value === null ? undefined : read(value);

/** before: the last result. Returns {tokens:{input,cached,output},cost:{amount,currency},subscription}, each one only if it is known. */
module.exports = function readSpending(before, {cost,cumulativeUsage,_meta}) {
  return {
    // The input has the tokens from the cache too.
    tokens:patch(before?.tokens,cumulativeUsage,({inputTokens:input,cachedReadTokens:cached,outputTokens:output}) => ({input,cached:cached ?? undefined,output})),
    cost:patch(before?.cost,cost,({amount,currency}) => ({amount,currency})),
    // The user can change to a model that another account pays, so an old answer does not stay.
    subscription:_meta?.[SUBSCRIPTION]
  };
};
