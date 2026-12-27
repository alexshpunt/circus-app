// The colors of an icon are drawn by its first copy in the page. That copy can be hidden, and then the others lose
// their colors. An icon that the page has more than once gets names of its own here.
let copies = 0;
module.exports = function ownColors(icon) {
  copies++;
  const names = [...icon.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
  return names.reduce((text,name) => text.replaceAll('"'+name+'"','"'+name+'-'+copies+'"')
    .replaceAll('#'+name+')','#'+name+'-'+copies+')'),icon);
};
