// The sheet under a web page and its marks. A page has its own colors, as on the web.
module.exports = `
.site-page {position:relative;overflow:hidden;scrollbar-gutter:auto;outline:none}
.site-page>* {position:absolute}
.site-size {left:0;top:0;pointer-events:none}
.site-picture {user-select:none}
.site-mark {pointer-events:none}
.site-mark.words {outline:none}
/* The page itself shows its marks and drawings. The sheet does it only while a picture stands in for the page. */
.site-page:has(>.site-picture[hidden])>:is(.site-mark,.snapshot) {opacity:0}
.framed-page {position:relative;overflow:hidden;scrollbar-gutter:auto}
.framed-page>iframe {position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff}
/* It stays there, so that it goes on and answers. */
.framed-page>iframe.away {opacity:0;pointer-events:none}
`;
