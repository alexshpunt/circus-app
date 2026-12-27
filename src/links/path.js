// The file that an address in a document means.
const WEB = /^([a-z][a-z\d+.-]*:|#|\/\/)/i;
// A name of a file can have the signs that end the path of an address.
const encodeName = path => encodeURI(path).replace(/[?#]/g,encodeURIComponent);

// A plain percent sign, such as in 100%.png, is a part of the name.
const encodePercent = href => href.replace(/%(?![\da-f]{2})/gi,'%25');

/**
 * name: the document, as a path in the project or a full one. Returns the same kind of path: in the project without its
 * folder, and outside of it the full one. Returns nothing for an address of the web and for a place in the same document.
 */
module.exports = function pathFrom(name,href,project = '') {
  if (WEB.test(href)) return;
  const root = project.replace(/\/$/,'') + '/';
  const {pathname} = new URL(encodePercent(href),'file://' + encodeName(name.startsWith('/') ? name : root + name));
  let path = pathname;
  // Bytes of another encoding than UTF-8 name no file here. The view says so.
  try {path = decodeURIComponent(pathname)} catch {}
  return path.startsWith(root) ? path.slice(root.length) : path;
};
