// Measures a view's people at their stations from the drawing itself, in the held pose, on both phones: each one's
// box, head box and face box (where a face shows). Every layer is rendered alone on a clear ground in a browser and
// its pixels are read, as the accepted module's own measure does (people/full/measure.mjs). Writes the view's
// measured file: offsets from the feet's point in drawing units.
// Usage: node measure-stations.mjs <view> <scene.json> <out module>
import {createRequire} from 'node:module';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {inflateSync} from 'node:zlib';
import {serve} from './serve.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const [view, sceneFile, outFile] = process.argv.slice(2);
const scene = JSON.parse(readFileSync(sceneFile, 'utf8')), DPR = 4;
const server = await serve(resolve(import.meta.dirname, '..'));
const browser = await chromium.launch();

/** A PNG's pixels (8-bit RGBA, not interlaced: what a browser's capture is). */
function pixels(png) {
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
const boxOf = (im, test) => {
  let x0 = im.width, y0 = im.height, x1 = -1, y1 = -1;
  for (let y = 0; y < im.height; y += 1) for (let x = 0; x < im.width; x += 1) if (test(im.data, (y * im.width + x) * 4)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : [x0 / DPR, y0 / DPR, (x1 + 1) / DPR, (y1 + 1) / DPR];
};

const results = {};
for (const phone of Object.keys(scene.phones)) {
  const P = scene.phones[phone];
  const page = await browser.newPage({viewport: {width: P.W, height: P.SH}, deviceScaleFactor: DPR});
  await page.goto(`${server.url}tools/measure.html`);
  await page.waitForFunction(() => window.measure);
  results[phone] = {};
  for (const slot of P.people) {
    const at = {feet: slot.feet, unit: slot.u}, shot = async what => {
      const shows = await page.evaluate(([v, id, w, place, size]) => window.measure.solo(v, id, w, place, size), [view, slot.crew, what, at, [P.W, P.SH]]);
      await page.waitForTimeout(80);
      return {shows, im: pixels(await page.screenshot({omitBackground: true, clip: {x: 0, y: 0, width: P.W, height: P.SH}}))};
    };
    const figure = await shot('figure'), head = await shot('head'), skin = await shot('skin');
    const want = await page.evaluate(id => window.measure.skin(id), slot.crew), rgb = [1, 3, 5].map(k => parseInt(want.slice(k, k + 2), 16));
    const solid = (d, i) => d[i + 3] > 127;
    const isSkin = (d, i) => d[i + 3] > 200 && Math.abs(d[i] - rgb[0]) < 7 && Math.abs(d[i + 1] - rgb[1]) < 7 && Math.abs(d[i + 2] - rgb[2]) < 7;
    const units = box => (box ? box.map((v, i) => (v - at.feet[i % 2]) / at.unit) : null);
    results[phone][slot.crew] = {name: slot.name, figure: units(boxOf(figure.im, solid)), head: units(boxOf(head.im, solid)), face: figure.shows ? units(boxOf(skin.im, isSkin)) : null, px: boxOf(figure.im, solid), slotBox: slot.box};
  }
  await page.close();
}
await browser.close();
server.close();

const phones = Object.keys(results), ids = Object.keys(results[phones[0]]), table = {};
let spread = 0;
for (const id of ids) {
  table[id] = {};
  for (const key of ['figure', 'head', 'face']) {
    const a = results[phones[0]][id][key], b = results[phones[1]][id][key];
    if (!a || !b) { table[id][key] = null; continue; }
    spread = Math.max(spread, ...a.map((v, i) => Math.abs(v - b[i])));
    table[id][key] = a.map((v, i) => Math.round(((v + b[i]) / 2) * 10) / 10);
  }
  for (const phone of phones) { const r = results[phone][id]; console.log(`${phone} ${r.name.padEnd(5)} drawn box ${r.px.map(v => v.toFixed(1)).join(', ')} | the room's slot box ${r.slotBox.join(', ')}`); }
}
console.log(`the two phones agree to ${spread.toFixed(2)} drawing units`);
const line = id => `  ${id}: Object.freeze({figure: ${JSON.stringify(table[id].figure)}, head: ${JSON.stringify(table[id].head)}, face: ${JSON.stringify(table[id].face)}}),`;
writeFileSync(outFile, `// Written by the measure tool (tools/measure-stations.mjs): do not edit by hand.
// View ${view}: each person's boxes at their station in the held pose, measured from the drawing itself (each layer
// rendered alone in a browser at both phone sizes and its pixels read), as the accepted module's own are: offsets from
// the feet's point in drawing units, as the picture has them (x to the picture's right, y down). [left, top, right,
// bottom]. face: where the face's skin shows, or null when no face shows. The two phones agree to ${spread.toFixed(2)} units.
export const MEASURED_${view} = Object.freeze({
${ids.sort().map(line).join('\n')}
});
`);
console.log(`${outFile} written`);
