// Gives a file of this window to the machine of an agent, in parts. The watcher keeps it there, see kept-files.mjs.
const PART_BYTES = 1024 * 1024;

async function toBase64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** link: the connection to the machine. told(share) hears how much of the file is there, from 0 to 1. Resolves with its path. */
async function keepFile(link, {file,name,told = () => {}}) {
  await link.opened;
  const id = crypto.randomUUID();
  for (let from = 0;;) {
    told(file.size ? from / file.size : 0);
    const part = file.slice(from,from + PART_BYTES),end = from + part.size,isLast = end >= file.size;
    const kept = await link.file('keep',{id,name,from,data:await toBase64(part),isLast});
    if (isLast) return kept.path;
    from = end;
  }
}

module.exports = {keepFile,toBase64};
