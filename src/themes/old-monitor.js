// The glass of an old monitor: lines and a darker edge over everything, and a press goes through.
/** place: the selector of what has the theme, over all of which it lies. */
module.exports = place => `
${place}[data-screen=CRT]::after {content:'';position:absolute;inset:0;z-index:2147483000;pointer-events:none;
  background:repeating-linear-gradient(#0000 0 2px,#00000038 2px 3px),radial-gradient(ellipse at center,#0000 62%,#00000066 100%)}
`;
