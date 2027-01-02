const actionIcon = require('action-icons');
const {chevron} = require('chevron');
const {reveal} = require('reveal');
const colorIcons = {project:'newProject',chat:'newChat',tab:'newTab',history:'archive',delete:'trash',hide:'hide',show:'show',clown:'newClown',clear:'clear',hush:'stop'};
const shapes = {
  folder:'M1 13V3a1 1 0 0 1 1-1h4l2 2h5a1 1 0 0 1 1 1M1 13l2.4-6h12l-2.6 6.5H1Z'
};
function icon(kind) {
  if (colorIcons[kind]) return actionIcon(colorIcons[kind]);
  if (kind === 'park' || kind === 'end') return require('cross').cross;
  if (kind === 'goto') return require('goto-icon');
  return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="'+shapes[kind]+'"/></svg>';
}
