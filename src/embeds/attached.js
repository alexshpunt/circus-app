// A file that the user sent, after the window forgot it. It looks as it did when it went: a picture alone, a film or a
// sound with its player, and the name of any other file. The user knows it, so it has no header and no buttons.
const fileLabel = require('message/file-label');
const {nameOf} = require('links/names');
const {create} = require('embeds/insert');
const PLAYERS = {film:'video',sound:'audio'};

/** path: where the file is. kind: see files/formats.js. picture: loaded. url: of a film or a sound. link: opens the file. */
module.exports = function drawAttached({path,kind,picture,url,size,link,esc}) {
  if (picture) return Object.assign(picture.cloneNode(),{alt:nameOf(path)});
  const media = url ? PLAYERS[kind] : undefined,card = create('span',{className:'resource'});
  if (media) card.append(create(media,{controls:true,preload:'metadata',src:url,ariaLabel:link.textContent}));
  link.className = 'filename';
  link.innerHTML = fileLabel({name:link.textContent,media,size,esc});
  card.append(link);
  return card;
};
