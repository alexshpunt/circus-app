// How an agent says that it needs a login: with this code of ACP, for a session, for a message or at the end of its work.
const AUTH_REQUIRED = -32000;

/**
 * The turn stops until the login. after: what comes then. 'send': the agent never took the message, so it goes again.
 * 'go-on': the agent has it. 'open': only the session has to open.
 */
function needLogin(turn, reason, after) {
  Object.assign(turn,{fault:'login',reason,login:{step:'need',after}});
  for (const key of ['notice','failure']) delete turn[key];
}
const isLoginError = error => error?.code === AUTH_REQUIRED;
module.exports = {isLoginError,needLogin};
