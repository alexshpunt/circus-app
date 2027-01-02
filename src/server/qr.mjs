// A QR code for an address, as text for a terminal. It has the versions 1 to 5 with the lowest correction, which need only one block.

/** [bytes for the data, bytes for the correction] of each version. */
const VERSIONS = [[19,7],[34,10],[55,15],[80,20],[108,26]];
/** The mode, the length and the end take so many bytes. */
const FRAME = 2;
const isMasked = (x, y) => (x + y) % 2 === 0;

/** The product of two numbers in the field of QR codes. */
function multiply(one, other) {
  let result = 0;
  for (let bit = 7;bit >= 0;bit--) {
    result = result << 1 ^ (result >> 7) * 0x11d;
    if (other >> bit & 1) result ^= one;
  }
  return result;
}
/** The bytes for the correction of the data: the rest of its division by a polynomial. */
function correctionOf(data, count) {
  const divisor = Array(count).fill(0),rest = Array(count).fill(0);
  divisor[count - 1] = 1;
  for (let i = 0,root = 1;i < count;i++,root = multiply(root,2)) {
    for (let j = 0;j < count;j++) divisor[j] = multiply(divisor[j],root) ^ (divisor[j + 1] ?? 0);
  }
  for (const byte of data) {
    const factor = byte ^ rest.shift();
    rest.push(0);
    divisor.forEach((each,i) => { rest[i] ^= multiply(each,factor); });
  }
  return rest;
}
/** Returns rows of true for a dark square, or nothing for a text that is too long. */
export function squaresOf(text) {
  const bytes = [...Buffer.from(text)],version = VERSIONS.findIndex(([count]) => bytes.length + FRAME <= count) + 1;
  if (!version) return;
  const [count,correction] = VERSIONS[version - 1],size = 17 + 4 * version;
  // 4 bits for bytes, 8 for the length, the text and 4 for the end.
  const bits = '0100' + [bytes.length,...bytes].map(byte => byte.toString(2).padStart(8,'0')).join('') + '0000';
  const data = bits.match(/.{8}/g).map(byte => parseInt(byte,2));
  for (let i = 0;data.length < count;i++) data.push(i % 2 ? 0x11 : 0xec);
  const all = [...data,...correctionOf(data,correction)].flatMap(byte => [...byte.toString(2).padStart(8,'0')].map(Number));

  const rows = Array.from({length:size},() => Array(size)),set = (x, y, isDark) => { if (rows[y] && x >= 0 && x < size) rows[y][x] = !!isDark; };
  for (let i = 0;i < size;i++) {
    set(6,i,i % 2 === 0);
    set(i,6,i % 2 === 0);
  }
  const drawRings = (left, top, radius, light) => {
    for (let y = -radius;y <= radius;y++) for (let x = -radius;x <= radius;x++) set(left + x,top + y,!light.includes(Math.max(Math.abs(x),Math.abs(y))));
  };
  for (const [x,y] of [[3,3],[size - 4,3],[3,size - 4]]) drawRings(x,y,4,[2,4]);
  if (version > 1) drawRings(size - 7,size - 7,2,[1]);
  // The lowest correction with the mask 0, twice: the squares tell it in this order.
  const format = [1,1,1,0,1,1,1,1,1,0,0,0,1,0,0].reverse();
  format.forEach((isDark,i) => {
    set(8,i < 6 ? i : i < 8 ? i + 1 : size - 15 + i,isDark);
    set(i < 8 ? size - 1 - i : i === 8 ? 7 : 14 - i,8,isDark);
  });
  set(8,size - 8,true);

  let next = 0;
  for (let right = size - 1,isUp = true;right > 0;right -= 2,isUp = !isUp) {
    if (right === 6) right--;
    for (let step = 0;step < size;step++) {
      const y = isUp ? size - 1 - step : step;
      for (const x of [right,right - 1]) if (rows[y][x] === undefined) rows[y][x] = !!((all[next++] ?? 0) ^ isMasked(x,y));
    }
  }
  return rows;
}
/** Returns the lines for a terminal, or nothing for a text that is too long. A line has two rows, and the colors do not follow the theme. */
export function drawCode(text) {
  const squares = squaresOf(text);
  if (!squares) return;
  const border = 2,at = (x, y) => squares[y - border]?.[x - border],length = squares.length + 2 * border,lines = [];
  for (let y = 0;y < length;y += 2) {
    const line = Array.from({length},(_,x) => ' ▀▄█'[!at(x,y) + 2 * !at(x,y + 1)]).join('');
    lines.push(`\x1b[97;40m${line}\x1b[0m`);
  }
  return lines.join('\n');
}
