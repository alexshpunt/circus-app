// All states of the program. A new state goes into the file of its place, see docs/states.md.
const places = [require('catalog/chat'),require('catalog/work'),require('catalog/trouble'),require('catalog/questions'),require('catalog/login'),require('catalog/message-field'),require('catalog/updates'),require('catalog/voice'),require('catalog/usage'),require('catalog/message-extras'),require('catalog/window'),require('catalog/feedback'),require('catalog/history'),require('catalog/draft-format'),require('catalog/drawings'),
  require('catalog/files'),require('catalog/changes'),require('catalog/comments'),require('catalog/panel'),require('catalog/kept-work'),require('catalog/task-list'),require('catalog/task-levels'),require('catalog/held-panel'),require('catalog/memory-places'),require('catalog/memory-records'),
  require('catalog/settings'),require('catalog/mcp'),require('catalog/agents'),require('catalog/extensions'),require('catalog/browser'),require('catalog/speech'),require('catalog/helpers'),require('catalog/emoji'),require('catalog/routines'),require('catalog/studio'),require('catalog/inbox'),
  require('catalog/chat-list'),require('catalog/search-chats'),require('catalog/helper-chats'),require('catalog/clowns'),require('catalog/clown-figure'),require('catalog/clown-routines'),require('catalog/subagents'),require('catalog/open-session'),require('catalog/folders'),require('catalog/projects'),require('catalog/archive')];
const idOf = words => words.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

/** [{id, place, name, about, world, stored, open}]. The ID is in the address of a state and stays the same with its name. */
exports.all = places.flatMap(({place,states}) => states.map(state => ({...state,place,id:idOf(place) + '/' + idOf(state.name)})));
