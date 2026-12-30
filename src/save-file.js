// Saves a file from the page into the folder for exports. In the Windows app the user chooses it, see windows/ExportFolder.cs.
/** source: a Blob, or the address of a picture. */
module.exports = function saveFile(name, source) {
  const isBlob = source instanceof Blob,href = isBlob ? URL.createObjectURL(source) : source;
  Object.assign(document.createElement('a'),{href,download:name}).click();
  // The browser reads the address after the press.
  if (isBlob) setTimeout(() => URL.revokeObjectURL(href),60_000);
};
