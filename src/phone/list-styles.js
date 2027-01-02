// The list of the chats as a panel of a phone.
module.exports = `
/* A finger scrolls the list. A chat moves with its menu. */
#tree :is(.group,.topic) .primary :is(.name,svg,img) {touch-action:pan-y!important}
#tree,#sections {overscroll-behavior:contain}
/* No keys and no edge to drag. */
kbd,#sidebarEdge {display:none!important}
`;
