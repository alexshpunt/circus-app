// The signs of a search field: older and newer, and what to search.
const line = (body, width) => '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+body+'</svg>';
module.exports = {
  /** The magnifier of the side panel. Its gradients have names of their own: the icon in the header of the chat is hidden in a narrow window, and a hidden one gives no color. */
  panel:require('action-icons')('find').replaceAll('ai-find-','ai-panel-find-'),
  providers:require('action-icons')('find').replaceAll('ai-find-','ai-providers-find-'),
  /** to: "up" or "down". */
  arrow:to => line('<path d="'+(to === 'up' ? 'M8 13V3M4 7l4-4 4 4' : 'M8 3v10m-4-4 4 4 4-4')+'"/>',1.35),
  sliders:line('<path d="M2 5h12M2 11h12"/><circle cx="10.5" cy="5" r="2" fill="#93c8fb"/><circle cx="5.5" cy="11" r="2" fill="#93c8fb"/>',1.5)
};
