// Cards of the sidebar with invented content, for the examples in the settings and for the UI kit.
const {shown,word} = require('agents/state');
const {harnessIcon} = require('agents/icon');
const {chevron} = require('chevron');
const actionIcon = require('action-icons');
const {cross} = require('cross');

// agent is what the chat tells of its agent. Nothing marks a chat that waits for a message.
// icon: the markup of an icon in place of the one of the agent.
const chat = (name, agent, {current,icon,tint,state,quiet,wait,unread,awake = true,parked} = {}) => {
  const mark = shown({state:state ?? 'idle',quiet,wait},{unread,awake}),label = word(mark,quiet);
  const classes = [current && 'current',mark && 's-'+mark,unread && 'unread',!awake && 'asleep'].filter(Boolean).join(' ');
  const rests = !['working','needs'].includes(state),button = parked ? ['Delete',actionIcon('trash')] : rests && ['Archive',cross];
  return `<div class="entry"><div class="row topic ${classes}" style="${tint ? `background-image:linear-gradient(color-mix(in srgb,${tint} 12%,transparent),color-mix(in srgb,${tint} 12%,transparent))` : ''}">
  <span class="light"></span><button class="primary">${icon ?? harnessIcon(agent)}<span class="name">${name}</span>${label ? `<span class="word">${label}</span>` : ''}</button>${button ? `<button class="icon-button" title="${button[0]}" aria-label="${button[0]}">${button[1]}</button>` : ''}</div></div>`;
};

// The two looks of a folded chat. helpers: [agent, state]. more: how many do not fit.
const states = mark => mark === 'asleep' ? mark : mark ? 's-'+mark : '';
const folded = (name, agent, count, body, {style = '',stack,calls = ''} = {}) => `<div class="entry folded ${stack ? 'stacked' : 'lined'}" style="${style}"><div class="row topic owns"><span class="light"></span><button class="primary" title="Open ${name}">${harnessIcon(agent)}<span class="name">${name}</span></button>${stack ? `<span class="count">${count}</span>` : ''}<button class="fold" aria-expanded="false" title="Show ${count} helpers of ${name}" aria-label="Show ${count} helpers of ${name}">${chevron()}</button>${calls}</div>${body}</div>`;
const calls = (mark, words) => `<span class="word calls s-${mark}">${words}</span>`;
const crew = (what, agents, {more = 0,word = ''} = {}) => `<div class="crew"><div class="dots">${agents.map(([kind,mark]) => `<button class="dot ${states(mark)}" title="Open the ${what}" aria-label="Open the ${what}"><span class="light"></span>${harnessIcon(kind)}</button>`).join('')}${more ? `<button class="rest" title="Show all ${what}s" aria-label="Show all ${what}s">+${more}</button>` : ''}</div>${word}</div>`;
const lined = (name, agent, helpers, options) => folded(name,agent,helpers.length + (options?.more ?? 0),crew('helper',helpers,options));
const stacked = (name, agent, count, edges, word = '') => folded(name,agent,count,`<div class="edges">${edges.map((mark,at) => `<button class="edge ${states(mark)}" style="--depth:${at + 1}" title="Show ${count} helpers" aria-label="Show ${count} helpers"><span class="light"></span></button>`).reverse().join('')}</div>`,{stack:true,style:'--edges:'+edges.length,calls:word});

// A folded project, alone or with the line of its chats. state: the most urgent one of its chats.
const project = (name, {state,line = ''} = {}) => `<div class="entry project ${line && 'lined'}"><div class="row group ${states(state)}"><span class="light"></span><button class="primary" aria-expanded="false" title="Project: ${name}">${actionIcon('folder')}<span class="name">${name}</span>${chevron()}${state ? `<span class="word">${word(state)}</span>` : ''}</button></div>${line}</div>`;
const linedProject = (name, chats, options) => project(name,{line:crew('chat',chats,options)});

const archive = body => `<div class="entry"><div class="row history"><button class="primary" aria-expanded="true">${actionIcon('archive')}<span class="name">Archive</span>${chevron()}</button><button class="icon-button" title="Empty the archive" aria-label="Empty the archive">${actionIcon('trash')}</button></div><div class="children">${body}</div></div>`;
const notice = (text, action) => `<div id="notice"><span>${text}</span>${action ? `<button>${action}</button>` : ''}</div>`;
const question = (text, yes) => `<div class="confirm" style="position:relative"><p>${text}</p><label><input type="checkbox">Don’t ask again</label><div><button>Cancel</button><button data-yes>${yes}</button></div></div>`;
const tree = html => `<div id="tree">${html}</div>`;

module.exports = {chat,calls,lined,stacked,project,linedProject,archive,notice,question,tree};
