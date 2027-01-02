// Prepares the pictures a creator chooses: checks them and makes two smaller JPEG copies. Redrawing also removes camera data such as the location.

const MAX_BYTES = 25 * 1024 * 1024;
export const isPicture = file => /^image\/(jpeg|png|webp)$/.test(file.type);
export async function toBitmap(file) {
  if (window.createImageBitmap) { try { return await createImageBitmap(file); } catch (e) { } }
  return new Promise((res, rej) => { const im = new Image(), u = URL.createObjectURL(file); im.onload = () => res(im); im.onerror = rej; im.src = u; });
}
export async function shrink(src, max, q) {
  const w0 = src.width, h0 = src.height, k = Math.min(1, max / Math.max(w0, h0));
  const c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height);
  return new Promise(res => c.toBlob(b => res(b), 'image/jpeg', q));
}
export async function processFile(file) {
  if (!isPicture(file)) throw new Error(`${file.name} is not a JPG, PNG or WebP image.`);
  if (file.size > MAX_BYTES) throw new Error(`${file.name} is larger than 25 MB.`);
  const bmp = await toBitmap(file);
  if (bmp.width < 600 && bmp.height < 600) throw new Error(`${file.name} is too small. Please use an image at least 600 pixels on its longest side.`);
  const full = await shrink(bmp, 2000, .86), thumb = await shrink(bmp, 700, .82);
  return { full, thumb, url: URL.createObjectURL(thumb) };
}
