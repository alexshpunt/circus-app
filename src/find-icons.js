// The signs of a search field: older and newer, and what to search.
const actionIcon = require('action-icons');
const {withGlyph} = require('themes/glyphs');
const tracks = '<path d="M2 5h6.5m4 0H14M2 11h1.5m4 0H14"/><circle cx="10.5" cy="5" r="2"/><circle cx="5.5" cy="11" r="2"/>';
const line = (body, width) => '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+body+'</svg>';
module.exports = {
  /** The magnifier of the side panel. Its gradients have names of their own: the icon in the header of the chat is hidden in a narrow window, and a hidden one gives no color. */
  panel:actionIcon('find').replaceAll('ai-find-','ai-panel-find-'),
  providers:actionIcon('find').replaceAll('ai-find-','ai-providers-find-'),
  /** to: "up" or "down". */
  arrow:to => withGlyph(line('<path d="'+(to === 'up' ? 'M8 13V3M4 7l4-4 4 4' : 'M8 3v10m-4-4 4 4 4-4')+'"/>',1.35),to),
  sliders:withGlyph(actionIcon.pair(`<g stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="#93c8fb">${tracks}</g>`,tracks),'sliders')
};
