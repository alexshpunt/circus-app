// The text of the script that runs inside a web page. It defines startInside(), see inside.js.
const PARTS = ['snapshots/content','snapshots/still','contents/text','live-page/anchors','live-page/layer','find-places','live-page/find','live-page/inside'];

module.exports = `const startInside = (() => {
  const parts = {${PARTS.map(name => JSON.stringify(name) + ':' + require.source(name)).join()}},made = {};
  function require(name) {
    if (!made[name]) parts[name](made[name] = {exports:{}},made[name].exports,require);
    return made[name].exports;
  }
  return require('live-page/inside');
})();`;
