// Splits the address of a link to a file into the path and the line: `src/pay.js:12`, also with a column or a last line.
// Without this, `README.md:9` is an address with the scheme `readme.md`. A name without an extension stays whole, because
// `localhost:3000` looks the same.
const LINE = /^(.*\.\w+):(\d+)(?:[:-]\d+)*$/;

module.exports = function lineOf(address) {
  const [,path = address,line] = LINE.exec(address) ?? [];
  return {path,line:line && Number(line)};
};
