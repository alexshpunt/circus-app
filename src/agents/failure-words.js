// The words for what a provider of a model says about a failure. Many providers send JSON, which is for programs.
const CAUSES = [
  [/overloaded|\b529\b/i,'The model is overloaded'],
  [/rate.?limit|too many requests|\b429\b/i,'The rate limit is reached'],
  [/\bE(CONN\w*|NOTFOUND|AI_AGAIN|TIMEDOUT)\b|fetch failed|network error|connection (error|lost|closed|refused)|timed out|socket hang up/i,'No connection to the model'],
  [/internal server error|bad gateway|service unavailable|\b50[0-4]\b/i,'The provider has an error']
];

function parse(json) {
  try { return JSON.parse(json); } catch { return undefined; }
}

/** The whole text, with the message in place of the JSON around it. */
function readable(text) {
  const at = text.indexOf('{'),data = at < 0 ? undefined : parse(text.slice(at)),error = data?.error ?? data;
  const message = typeof error === 'string' ? error : error?.message;
  if (typeof message !== 'string' || !message) return text;
  const lead = [text.slice(0,at).replace(/[\s:]+$/,''),error.type].filter(part => typeof part === 'string' && part).join(' ');
  return (lead && lead + ': ') + message;
}

/** The cause in a few words, for a place with one line. */
function brief(text) {
  return CAUSES.find(([pattern]) => pattern.test(text))?.[1] ?? readable(text).trim().split('\n')[0];
}

module.exports = {readable,brief};
