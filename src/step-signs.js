// The signs on the buttons of a step and of a block of work. Each step has four of them, so a long chat has thousands. They are
// masks and no <svg>, for the same reason as the chevron, see chevron.js.
const {glyphImage} = require('themes/glyphs');
module.exports = drawings => {
  const mask = html => {
    const svg = /<svg[^]*<\/svg>/.exec(html)[0].replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"').replaceAll('currentColor','black');
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  };
  return {
    sign:name => `<i class="step-sign ${name}" aria-hidden="true"></i>`,
    css:`.step-sign {display:block;width:16px;height:16px;background:currentColor;mask:center/contain no-repeat}
${Object.entries(drawings).map(([name,html]) => `.step-sign.${name} {mask-image:${glyphImage(name === 'zoom' ? 'find' : name,mask(html))}}`).join('\n')}`
  };
};
