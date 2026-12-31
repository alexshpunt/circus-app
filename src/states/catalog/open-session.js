const {row,core,LONG} = require('sidebar'),{chat,newChat,minutesAgo,said} = require('world');
const NAMES = ['Faster start page','Photos of each cake','Refund of a double order','Prices for the winter','Move to the new bank'];
const list = (names = NAMES) => ({method}) => method === 'session/list' ? {result:{sessions:names.map((title, n) => ({sessionId:'s' + n,title,cwd:'/home/ada',updatedAt:minutesAgo(40 * 5 ** Math.min(n,5))}))}} : undefined;
const talks = w => ({...w.talks(),s0:[said(41,true,'The start page is slow.'),said(40,false,'The photos are too large. Smaller ones load in half of the time.')]});
/** The new chat with the list open. last: what the user does then. */
const open = (name, host, last, more) => ({name,world:w => ({selected:'new',talks:talks(w),host:{answerCore:core(),...host},...more?.()}),async open(stage) {
  await stage.press('#openSession');
  await last(stage);
}});
const see = (...place) => stage => stage.see(place);
const pick = async ({press}) => press(['.pop-list .pop-row',NAMES[0]]);
const terminal = {answerAgent:list(),answerCore:core({open:[{session:'s0',terminal:'t12'}]})};

module.exports = {place:'Open Session',states:[
  open('Agent is asked for its sessions',{silent:{'session/list':true}},see('.pop-list','Asking')),
  open('Earlier sessions of the agent',{answerAgent:list()},see('.pop-list .pop-row',NAMES[0])),
  open('No earlier sessions',{answerAgent:list([])},see('.pop-list','no earlier sessions')),
  open('Agent did not tell its sessions',{answerAgent:({method}) => method === 'session/list' ? {error:'The folder of the sessions is locked'} : undefined},see('.pop-list','Try again')),
  open('Hundred sessions',{answerAgent:list(Array.from({length:100},(_, n) => 'Order ' + (n + 1)))},see('.pop-list .pop-row','Order 9')),
  open('Very long names and one without a name',{answerAgent:list([LONG,'','Supercalifragilistic'.repeat(6)])},see('.pop-list .pop-row','Untitled session')),
  open('Search for a session',{answerAgent:list()},async ({see,type,pause}) => {await see(['.pop-list .pop-row',NAMES[0]]);await type('.pop.show input','cake');await pause(200)}),
  open('Search finds no session',{answerAgent:list()},async ({see,type,pause}) => {await see(['.pop-list .pop-row',NAMES[0]]);await type('.pop.show input','zebra');await pause(200)}),
  open('Session is in Circus already',{answerAgent:list()},see('.pop-list .pop-row','In Circus'),() => ({list:[newChat(),chat('s1','Photos of each cake'),chat('retry','Payment retries')]})),
  open('Session is open in a terminal',terminal,see('.pop-list .pop-row','Open in t12')),
  open('Question before a session of a terminal opens',terminal,async stage => {await pick(stage);await stage.see('.session-question')}),
  open('Session opens',{answerAgent:list(),silent:{'session/resume':true}},async stage => {await pick(stage);await stage.see('#opening')}),
  open('Session is open',{answerAgent:list()},async stage => {await pick(stage);await stage.see(['#chat .turn','The photos are too large'])}),
  open('Session did not open',{answerAgent:list(),silent:{'session/resume':'The file of the session is damaged'}},async stage => {await pick(stage);await stage.see(['button','Try again'])}),
  open('Opening of a session was cancelled',{answerAgent:list(),silent:{'session/resume':true}},async stage => {
    await pick(stage);
    await stage.see('#opening');
    await stage.key('Escape');
    await stage.see('#openSession');
  })
]};
