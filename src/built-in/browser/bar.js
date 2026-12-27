// The two bars of a browser. The first one is about the page: the way through the pages, the address and the menu.
// The second one is about the comments: what the user marks with, then the list. The drawing tools come from snapshots.
const noteBar = composerIcon => `<div class="review-bar note-bar" role="toolbar" aria-label="Annotations">
  <button class="inspect" aria-pressed="false" aria-label="Select element" title="Select an element to annotate (Esc to cancel)">${composerIcon('select')}<span class="inspect-name">Select element</span></button>
  <button class="review-count" aria-expanded="false" title="Annotations">${composerIcon('prompt')}<span></span></button>
</div>`;
const menuTool = (textIcon,what) => `<button class="page-menu" aria-haspopup="menu" title="Menu: ${what}" aria-label="Menu">${textIcon('menu')}</button>`;

const bar = (textIcon,menu = '') => `<div class="review-bar">
  <button data-go="back" title="Back (Alt+←)" aria-label="Back">${textIcon('send')}</button>
  <button data-go="forward" title="Forward (Alt+→)" aria-label="Forward">${textIcon('send')}</button>
  <button data-go="reload" title="Reload (Ctrl+R)" aria-label="Reload">${textIcon('reload')}</button>
  <span class="address-box"><input class="address pop-filter" aria-label="Address or search" placeholder="Address or search" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="bookmark" hidden></button></span>
  ${menu}
</div>`;

// While a page loads, Reload is Stop.
function showLoading(button,loading,textIcon) {
  button.innerHTML = textIcon(loading ? 'close' : 'reload');
  button.title = loading ? 'Stop (Esc)' : 'Reload (Ctrl+R)';
  button.setAttribute('aria-label',loading ? 'Stop' : 'Reload');
}
module.exports = {bar,noteBar,menuTool,showLoading};
