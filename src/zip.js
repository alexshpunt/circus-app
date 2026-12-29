// Makes a ZIP archive. It does not compress: most files of an export are pictures, which are small already.
const MOST = 0xffffffff,UTF8_NAMES = 0x800,VERSION = 20;
const TABLE = Uint32Array.from({length:256},(_,value) => {
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? value >>> 1 ^ 0xedb88320 : value >>> 1;
  return value;
});
function checksumOf(bytes) {
  let sum = MOST;
  for (const byte of bytes) sum = TABLE[(sum ^ byte) & 255] ^ sum >>> 8;
  return ~sum >>> 0;
}
/** fields: [size in bytes, value]. */
function pack(...fields) {
  const view = new DataView(new ArrayBuffer(fields.reduce((sum,[size]) => sum + size,0)));
  let at = 0;
  for (const [size,value] of fields) {
    if (size === 2) view.setUint16(at,value,true);
    else view.setUint32(at,value,true);
    at += size;
  }
  return new Uint8Array(view.buffer);
}
// The time of MS-DOS: the year from 1980, and steps of two seconds.
const stampOf = time => (time.getFullYear() - 1980 << 25 | time.getMonth() + 1 << 21 | time.getDate() << 16 | time.getHours() << 11 | time.getMinutes() << 5 | time.getSeconds() >> 1) >>> 0;

/** files: [{name, content}], content: a Blob or a text. Resolves with the archive as a Blob. */
module.exports = async function zip(files, now = new Date()) {
  const parts = [],list = [],time = stampOf(now);
  let at = 0,listSize = 0;
  for (const {name,content} of files) {
    const bytes = new Uint8Array(await new Blob([content]).arrayBuffer()),title = new TextEncoder().encode(name);
    const facts = [[2,VERSION],[2,UTF8_NAMES],[2,0],[4,time],[4,checksumOf(bytes)],[4,bytes.length],[4,bytes.length],[2,title.length],[2,0]];
    const entry = pack([4,0x02014b50],[2,VERSION],...facts,[2,0],[2,0],[2,0],[4,0],[4,at]);
    parts.push(pack([4,0x04034b50],...facts),title,new Blob([bytes]));
    list.push(entry,title);
    listSize += entry.length + title.length;
    at += 30 + title.length + bytes.length;
    if (at + listSize > MOST) throw new Error('These files are too large for one archive');
  }
  const end = pack([4,0x06054b50],[2,0],[2,0],[2,files.length],[2,files.length],[4,listSize],[4,at],[2,0]);
  return new Blob([...parts,...list,end],{type:'application/zip'});
};
