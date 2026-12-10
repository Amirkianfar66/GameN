// A PNG's pixels (8-bit RGBA, not interlaced: what a browser's capture is), and the box of the pixels that pass a test.
import {inflateSync} from 'node:zlib';

export function pixels(png) {
  let at = 8, width = 0, height = 0;
  const data = [];
  while (at < png.length) {
    const length = png.readUInt32BE(at), type = png.toString('ascii', at + 4, at + 8);
    if (type === 'IHDR') { width = png.readUInt32BE(at + 8); height = png.readUInt32BE(at + 12); if (png[at + 16] !== 8 || png[at + 17] !== 6) throw new Error('Not 8-bit RGBA'); }
    if (type === 'IDAT') data.push(png.subarray(at + 8, at + 8 + length));
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(data)), stride = width * 4, out = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x += 1) {
      const a = x >= 4 ? out[y * stride + x - 4] : 0, b = y ? out[(y - 1) * stride + x] : 0, c = x >= 4 && y ? out[(y - 1) * stride + x - 4] : 0;
      let v = line[x];
      if (filter === 1) v += a; else if (filter === 2) v += b; else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[y * stride + x] = v & 255;
    }
  }
  return {width, height, data: out};
}
/** The box of the pixels that pass, in CSS px (dpr: the capture's scale): [left, top, right, bottom], or null. */
export function boxOf(im, test, dpr = 1) {
  let x0 = im.width, y0 = im.height, x1 = -1, y1 = -1;
  for (let y = 0; y < im.height; y += 1) for (let x = 0; x < im.width; x += 1) if (test(im.data, (y * im.width + x) * 4)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : [x0 / dpr, y0 / dpr, (x1 + 1) / dpr, (y1 + 1) / dpr];
}
export const solid = (d, i) => d[i + 3] > 127;
