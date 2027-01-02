// A message of another agent. It is a step of the work and never stands in the place of the user, see docs/design-chat.md.
const {harnessIcon} = require('agents/icon');
const {chevron} = require('chevron');
const actionIcon = require('action-icons');

const esc = text => String(text).replace(/[&<>"]/g,sign => `&#${sign.charCodeAt()};`);
const START = 400;
// The row has one line, so it shows the words of the Markdown without its signs.
const startOf = text => text.slice(0,START)
  .replace(/^\s*(?:```.*|[-*_]{3,}|[#>]+|[-*+]|\d+[.)])(?:\s+|$)/gm,'')
  .replace(/!?\[([^\]\n]*)\]\([^)\n]*\)/g,'$1').replace(/\*\*|__|`/g,'').replace(/\s+/g,' ').trim();

// The same drawing can stand in a part of the page that is hidden, and its gradients show nothing then.
const ownColors = (drawing, id) => drawing.replace(/(id="|url\(#)/g,`$1${id}-`);

/**
 * The step. id: of the element. turn, step: its place. message: {t, name, word, bad, good, text}. agent: the ID of its agent,
 * for the icon, or icon: a name of action-icons.js. tip: the title of the row. buttons, body: HTML.
 */
function rowHtml({id,turn,step,message:{t,word,bad,good,text},name,agent,icon,tip,buttons,body,open}) {
  return `<details class="call hc" id="${id}" data-t="${turn}" data-j="${step}" ${open ? 'open' : ''}><summary title="${esc(tip)}">
    <time>${esc(t)}</time><span class="sender">${icon ? ownColors(actionIcon(icon),id) : harnessIcon(agent)}</span><strong>${esc(name)}</strong>${word ? `<span class="word ${bad ? 'bad' : good ? 'good' : ''}">${esc(word)}</span>` : ''}${chevron()}
    <span class="argument">${esc(startOf(text))}</span><div class="call-actions">${buttons}</div></summary>
    <div class="call-content"><div class="hc-body md">${body}</div></div></details>`;
}

/**
 * The messages of other agents in a chat. senders: see message/senders. messageOf(step): the message of a step.
 * isTask(message, turn, step): it gave this helper its task. markdown(text): HTML. once: see patch.js.
 */
function createAgentMessages({senders,messageOf,isTask,markdown,once,copy,icons}) {
  function html(message, turn, step, side = false) {
    const {name,agent,chat} = senders.of(message),id = `${side ? 'side' : 'inline'}-${turn}-${step}`;
    const task = isTask(message,turn,step);
    const goTo = chat ? `<button data-open-sender title="Go to ${esc(chat.name)}">${icons.goto}</button>` : '';
    return once(id,rowHtml({id,turn,step,name,agent,icon:message.isTaskAgain && 'task',message:task ? {...message,word:'gave the task'} : message,
      tip:[name,message.address].filter((part,at,all) => part && all.indexOf(part) === at).join(' · '),
      buttons:`${goTo}<button data-copy-message title="Copy">${icons.copy}</button>`,
      body:message.text ? markdown(message.text) : '<p>No text.</p>',
      open:message[side ? 'sideOpen' : 'open'] ?? (task && !side)}));
  }
  function press(button) {
    const message = messageOf(button.closest('.hc'));
    if (button.matches('[data-copy-message]')) copy(message.text);
    else senders.open(message);
  }
  return {html,press};
}

module.exports = {createAgentMessages,rowHtml,startOf};
