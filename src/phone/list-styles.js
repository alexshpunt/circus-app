// The list of the chats as a panel of a phone. A finger needs 44px, which are 39px here: the scale of phone/index.js makes the rest.
module.exports = `
:host>nav {--row:39px!important;--indent:18px}
/* A finger scrolls the list. A chat moves with its menu. */
#tree :is(.group,.topic) .primary :is(.name,svg,img) {touch-action:pan-y!important}
#tree,#sections,#found {overscroll-behavior:contain}
nav :not(input,textarea) {-webkit-touch-callout:none}
/* No keys and no edge to drag. */
kbd,#sidebarEdge {display:none!important}
/* No button of the window stands on the right. */
.sidebar-head {padding-right:calc(var(--edge-gap) - 3px)}
.sidebar-head .icon-button {--plate-x:6.5px;--plate-y:6.5px}
.row .icon-button {--plate-x:6.5px}
/* A chat goes into the archive from its menu, so that a finger does not do it by mistake. */
.row [data-action=park] {display:none}
/* The icons of the helpers only show their state. The chevron opens them as rows. */
:is(.crew button,.edge) {pointer-events:none!important}
.fold {width:39px}
#found .hits button,#found .rest {min-height:39px}
.find-field {height:39px}
.find-field .icon-button {--tool-slot:39px;margin-right:-4px}
#foot {grid-template-columns:1fr 1fr}
/* The rows of a page, such as the settings, come as a panel of their own. */
nav.on-page #sections {animation:phone-rows .24s cubic-bezier(.2,.8,.2,1)}
@keyframes phone-rows {from {transform:translateX(30%);opacity:0}}
@media (prefers-reduced-motion:reduce) {nav.on-page #sections {animation:none}}
/* On its side a phone has no room for parts that stay. The list scrolls with all of them. */
@media (height < 480px) {
  /* No state: each state has the height of the window. */
  :host>nav {container-type:normal;overflow:hidden auto;overscroll-behavior:contain}
  .sidebar-head {position:sticky;top:0;z-index:2;background:linear-gradient(var(--head-paper),var(--head-paper)) var(--paper)}
  :is(#list,#sections,#found) {flex:none;overflow:visible}
  /* No state: each state has the height of the window. */
  #clowns:not([hidden]),#shelf:not([hidden]) {max-height:none}
  :is(#clowns,#shelf)>.entry>.children {overflow:visible}
}
`;
