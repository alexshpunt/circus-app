// A picture as an agent takes it. Every agent takes these types. A picture of another type becomes a JPEG.
const COMMON = /^image\/(png|jpeg|gif|webp)$/;
// The models make larger pictures smaller anyway, and a message with a big screenshot takes long.
const MAX_BYTES = 1024 * 1024;
const MAX_EDGE = 2000;
const JPEG_QUALITY = .9;

/** Gives the file itself, or a smaller or other picture of it as a Blob. */
module.exports = async function fitPicture(file) {
  if (COMMON.test(file.type) && file.size <= MAX_BYTES) return file;
  const image = await createImageBitmap(file);
  const scale = Math.min(1,MAX_EDGE / Math.max(image.width,image.height));
  const canvas = new OffscreenCanvas(Math.max(1,Math.round(image.width * scale)),Math.max(1,Math.round(image.height * scale)));
  const context = canvas.getContext('2d');
  // JPEG has no transparency, and without paper it would be black.
  context.fillStyle = 'white';
  context.fillRect(0,0,canvas.width,canvas.height);
  context.drawImage(image,0,0,canvas.width,canvas.height);
  return canvas.convertToBlob({type:'image/jpeg',quality:JPEG_QUALITY});
};
