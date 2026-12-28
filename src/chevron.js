// The one chevron of the interface. It says that its label opens something, and always stands to the
// right of that label: down when open and on a button with a list, right when closed.
exports.chevron=(direction='')=>`<span class="chevron ${direction}" aria-hidden="true"><svg viewBox="0 0 10 6"><path d="m1 1 4 4 4-4"/></svg></span>`;

// The span is a line of text, and "middle" puts the drawing at half the height of its lowercase
// letters. The drawing is half as tall as they are. The doubled class wins over the icon sizes of
// the containers.
exports.css=`
.chevron {flex:none;color:var(--icon)}
.chevron.chevron>svg {
  display:inline-block;vertical-align:middle;width:5.5px;height:3.3px;margin:0;overflow:visible;
  fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;
}
.chevron.right>svg,details:not([open])>summary .chevron>svg,
[aria-expanded=false]:not([aria-haspopup])>.chevron>svg {transform:rotate(-90deg)}
.chevron.left>svg {transform:rotate(90deg)}
.chevron.up>svg {transform:rotate(180deg)}
:is(summary,button,.pop-row):hover .chevron {color:var(--icon-hover)}
/* Alone in a button, the drawing is in the center of the button, not on a line of text. */
button>.chevron:only-child {display:grid}
/* The browser draws a triangle in a field with suggestions. */
input[list]::-webkit-calendar-picker-indicator {
  appearance:none;box-sizing:border-box;width:16px;height:16px;padding:0;color:transparent;
  background:var(--icon);cursor:pointer;
  mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m1 1 4 4 4-4'/%3E%3C/svg%3E") center/5.5px 3.3px no-repeat;
}
input[list]:hover::-webkit-calendar-picker-indicator {background:var(--icon-hover)}
`;
