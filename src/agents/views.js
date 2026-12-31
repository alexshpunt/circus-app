// What the chat shows of a working agent. The main answer is wider than the others and the last one, at the right edge.
const {doing,shown} = require('agents/state');
const {harnessIcon} = require('agents/icon');
const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');

function nowHtml(agent, {harness,duration = '',wordless = false} = {}) {
  const text = doing(agent);
  return `<div class="now s-${shown(agent)}" role="status" aria-label="${esc(text)}">${harnessIcon(harness)}<span class="doing">${wordless ? '' : esc(text)}</span>${duration && `<time>${duration}</time>`}</div>`;
}
// What the current step writes, below its line: a thought, or code and output as they come.
function nowTextHtml({text,code}) {
  return text && `<div class="now-text ${code ? 'now-code' : 'now-thought'}">${esc(text)}</div>`;
}
function faultHtml({fault,why = 'The work so far is kept.'}, retry) {
  return `<div class="launch-error" role="alert"><strong>${esc(fault)}</strong><span>${esc(why)}</span><button class="minibtn" data-retry>${retry}</button></div>`;
}
const permissions = ['Allow once','Always allow in this chat','Deny'];
function askHtml({text,answers,command,about,field,choices:names = permissions}) {
  const button = (label,main = false) => `<button class="${main ? 'mainbtn' : 'minibtn'}" data-answer="${esc(label)}">${esc(label)}</button>`;
  const isPermission = !answers,subject = command ?? about,[title,...rest] = text.split(/\n{2,}/);
  const choices = isPermission
    ? names.map((name,at) => button(name,!at)).reverse().join('')
    : answers.map(answer => button(answer)).join('') + (field ? '<button class="mainbtn" data-send title="Send the answer (Ctrl+Enter)">Send answer</button>' : '');
  return `<section class="ask" aria-label="${isPermission ? 'The agent asks for permission' : 'The agent asks a question'}"><strong>${esc(title)}</strong>${rest.map(part => `<p>${esc(part)}</p>`).join('')}
    ${subject ? `<pre>${esc(subject)}</pre>` : ''}${field ? '<textarea rows="4" aria-label="Your answer" placeholder="Your answer…"></textarea>' : ''}<div class="ask-actions">${choices}</div></section>`;
}
module.exports = {nowHtml,nowTextHtml,faultHtml,askHtml};
