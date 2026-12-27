// An address as the history keeps it: without the secret of a one-time link, such as a sign-in or a password reset.
const {pageName} = require('./address');

// These names always hold a secret. A name can have more words around it, such as reset_password_token.
const SECRET = /(^|[-_.])(passwd|pwd|otp|totp|jwt|assertion|credential|signature|sig|nonce|apikey)s?($|[-_.])|token|secret|password|^(saml(request|response|art)|relaystate|oobcode|authuser_code|sessionkey|accesskey|x-amz-.*)$/i;
// These names hold a secret or an ordinary word: `code=EUR`, `key=title`.
const MAYBE = /(^|[-_.])(code|key|hash|state|verifier|verification|confirmation|confirm|reset|login|signin|link|activation|ticket|sid|session|sessionid|auth|magic|pin|invitation|invite)($|[-_.])|(code|key|hash)$/i;
// `id` names a document or an app: /open?id=1AbC…
const SHORT = /^(?!(q|id)$)[a-z]{1,2}$/i;
// The next part of such a path is often the secret itself: /reset/Qx81…
// Some of these words also stand in a longer name: password_reset, email-login, shared_invite.
const ONE_TIME = /^(([a-z]+[-_])*(reset|recover|recovery|password|passwords|verify|verification|confirm|confirmation|magic|login|signin|sign[-_]?in|activate|activation|invite|invitation)([-_][a-z]+)*|forgot|auth|sso|invites|invitations|join|unlock|token|otp)$/i;
const JWT = /^ey[\w-]{8,}\.[\w-]+(\.[\w-]*)?$/;

// getting-started-2024, oauth2-guide-v2
const isWords = text => /^([a-z]+|oauth2|saml2)([-_.]([a-z]+|v?\d{1,4}))*$/i.test(text) && !/[a-z][A-Z]\w*[A-Z]/.test(text);
/** A text that nobody types: long, with digits or with letters in both cases. */
const isRandom = text => text.length >= 16 && /^[\w.~+/=:-]+$/.test(text) && !isWords(text) && (/\d/.test(text) || /[a-z][A-Z]/.test(text));
const isCode = text => /^[\w-]*\d{4}[\w-]*$/.test(text) && !isWords(text) || isRandom(text);
const plain = text => {
  try { return decodeURIComponent(text.replaceAll('+',' ')); } catch { return text; }
};

function isSecret(name, value) {
  if (!value) return false;
  if (SECRET.test(name) || JWT.test(value) || MAYBE.test(name) && isCode(value) || SHORT.test(name) && isRandom(value)) return true;
  // An address in a parameter can have a secret of its own.
  return /^https?:\/\//i.test(value) && URL.canParse(value) && cleaned(value) !== new URL(value).href;
}
// Only the values go. The rest stays as the site wrote it.
const cleanQuery = query => query.split('&').map(pair => {
  const [name,...rest] = pair.split('='),value = plain(rest.join('='));
  // `?Qx81…` is a secret without a name.
  if (!rest.length) return isRandom(plain(name)) ? '' : pair;
  return isSecret(plain(name),value) ? name + '=' : pair;
}).join('&');
function cleanPath(path) {
  const parts = path.split('/'),last = parts.length - 1;
  const from = parts.findIndex(part => ONE_TIME.test(part));
  if (from < 0) return path;
  const isCut = (part, index) => index > from && (isCode(plain(part)) || isTicket(plain(part)));
  // The slash before the last part stays. The other parts stay as they are, also the empty one of an address in the path.
  return parts.flatMap((part,index) => !isCut(part,index) ? [part] : index === last ? [''] : []).join('/');
}
// Django writes c5x2q1-0f3e…, others a short code.
const isTicket = part => part.length >= 8 && /\d/.test(part) && /[a-z]/i.test(part) && !isWords(part);
const cleanPart = text => {
  const [path,...query] = text.split('?');
  return cleanPath(path) + (query.length ? '?' + cleanQuery(query.join('?')) : '');
};

function cleaned(address) {
  if (!URL.canParse(address)) return address;
  const url = new URL(address);
  url.username = url.password = '';
  url.pathname = cleanPath(url.pathname);
  url.search = cleanQuery(url.search.slice(1));
  // An anchor is a place in the page. Only an address after #/ or #! is a page of its own.
  url.hash = /^#[/!]/.test(url.hash) ? cleanPart(url.hash.slice(1)) : '';
  return url.href;
}
module.exports = {withoutSecrets:address => cleaned(pageName(address))};
