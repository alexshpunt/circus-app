// Drawing on any view. The layer of a picture is transparent, so the live content stays readable under the marks.
module.exports = `
.snapshot {position:absolute;z-index:3;pointer-events:none;outline:none;user-select:none;text-align:left}
.snapshot.gone {display:none}
.snapshot.picture-page {padding:0}
.snapshot .picture-frame {display:block;width:100%;height:100%;max-width:none}
.snapshot .picture-frame>img {width:100%;height:100%;border-radius:0;box-shadow:none;opacity:0}
.snapshot:not(.still) .sent {display:none}
.snapshot.still .picture-frame>img {opacity:1;box-shadow:0 0 0 1px var(--rule),var(--shadow)}
.snapshot.picture-page:focus-visible .picture-frame>img {box-shadow:none}
.snapshot :is(.picture-hint,.grown) {display:none}
.snapshot :is(.picture-pin,.remove-line) {pointer-events:auto}
.snapshot .hit {pointer-events:none}
.drawing .snapshot .hit {pointer-events:stroke}
#main .drawing {position:relative;cursor:crosshair;user-select:none}
#main .drawing>:not(.snapshot) {pointer-events:none}
.review-bar .draw-view:first-child {margin-left:auto}
.draw-view>span {display:contents}
.draw-view>span[hidden] {display:none}
`;
