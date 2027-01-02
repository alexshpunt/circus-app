// The window on a phone: the list of the chats and the chat in use lie over each other, and one of them is on the screen.
module.exports = `
.phone :is(.chat-strip,#titlebar,.drop-preview,.sash) {display:none!important}
.phone .shell-body {overflow:hidden;touch-action:pan-x pan-y}
.phone :is(#projects,.panes) {position:absolute;inset:0;width:100%!important;max-width:none!important;box-shadow:none;will-change:transform}
.phone #projects[hidden] {display:block}
/* The chat lies over the list, as it comes from the right. */
.phone #projects {z-index:1}
.phone .panes {z-index:2;box-shadow:0 0 24px #0003}
.phone[data-place=chats] .panes,.phone[data-place=chat] #projects {visibility:hidden}
`;
