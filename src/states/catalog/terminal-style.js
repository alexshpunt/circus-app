// States of other places again in the style Terminal, because it draws levels, chosen values, questions and switched-off parts in its own way.
const inStyle = current => ({'circus.themes':JSON.stringify({current})});
const TERMINAL = inStyle({style:'Terminal',mode:'Dark'});
/** The states with these names of one file of the catalogue. */
const of = ({states}, ...names) => names.map(name => {
  const state = states.find(state => state.name === name);
  if (!state) throw new Error('No state has the name ' + name);
  return {...state,stored:{...state.stored,...TERMINAL}};
});

module.exports = {place:'Terminal style',states:[
  ...of(require('catalog/chat'),'Files in the answer: picture, code, table, page, Markdown','Settings of the chat'),
  ...of(require('catalog/work'),'Plan of the agent'),
  ...of(require('catalog/questions'),'One question with options'),
  ...of(require('catalog/changes'),'One changed file'),
  ...of(require('catalog/usage'),'Last models come first'),
  ...of(require('catalog/task-list'),'All tasks: of several chats'),
  ...of(require('catalog/settings'),'Questions: one is off','Helpers: stack of cards','Notifications: window in the browser','Themes: the current theme'),
  ...of(require('catalog/chat'),'Conversation').map(state => ({...state,name:'Conversation in light mode',stored:inStyle({style:'Terminal',mode:'Light'})})),
  ...of(require('catalog/clown-figure'),'Waits').map(state => ({...state,name:'Clown with the lines of Minimal',stored:inStyle({style:'Terminal',mode:'Dark',mascots:'Minimal'})}))
]};
