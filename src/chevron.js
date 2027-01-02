// The one chevron of the interface. It says that its label opens something, and always stands to the
// right of that label: down when open and on a button with a list, right when closed.
exports.chevron=(direction='')=>`<span class="chevron ${direction}" aria-hidden="true"><i></i></span>`;
const drawing=`url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m1 1 4 4 4-4'/%3E%3C/svg%3E")`;

// The span is a line of text, and "middle" puts the drawing at half the height of its lowercase
// letters. The drawing is half as tall as they are. The doubled class wins over the icon sizes of
// the containers. It is a mask and no <svg>: a long chat has thousands of them, and for each picture on the screen the browser walks
// through every <svg> of all open chats, also of the hidden ones.
exports.css=`
.chevron {flex:none;color:var(--icon)}
.chevron.chevron>i {
  display:inline-block;vertical-align:middle;width:5.5px;height:3.3px;margin:0;
  background:currentColor;mask:${drawing} center/100% 100% no-repeat;
}
/* In Terminal it is a character. */
:is([data-style=Terminal],:host-context([data-style=Terminal])) .chevron.chevron>i {width:1ch;height:12px;mask:none;background:none;font:400 11px/12px var(--ui-face);font-style:normal}
:is([data-style=Terminal],:host-context([data-style=Terminal])) .chevron.chevron>i::before {content:'▾';display:block;text-align:center}
.chevron.right>i,details:not([open])>summary .chevron>i,
[aria-expanded=false]:not([aria-haspopup])>.chevron>i {transform:rotate(-90deg)}
.chevron.left>i {transform:rotate(90deg)}
.chevron.up>i {transform:rotate(180deg)}
:is(summary,button,.pop-row):hover .chevron {color:var(--icon-hover)}
/* Alone in a button, the drawing is in the center of the button, not on a line of text. */
button>.chevron:only-child {display:grid}
/* The browser draws a triangle in a field with suggestions. */
input[list]::-webkit-calendar-picker-indicator {
  appearance:none;box-sizing:border-box;width:16px;height:16px;padding:0;color:transparent;
  background:var(--icon);cursor:pointer;
  mask:${drawing} center/5.5px 3.3px no-repeat;
}
input[list]:hover::-webkit-calendar-picker-indicator {background:var(--icon-hover)}
`;
