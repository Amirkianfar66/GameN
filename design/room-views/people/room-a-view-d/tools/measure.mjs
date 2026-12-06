// Room A, views B to E: measures each person at their station from the drawing itself, on the three stages. The person's own
// layer is captured alone on a clear ground, with room round the stage so that what passes its edge is still
// measured, and the drawn pixels' box is read: the whole figure and the head alone, in stage px and, from the feet's
// point, in drawing units (what the tags' layout is given).
// It also reads the skin of each face: its own colour, and the colour drawn on the lamp's side and on the far side
// (the Lead's condition of 19 November: faces and skin keep their own colour on the lit side).
// Usage: node tools/measure.mjs <root> <record json> <view> [measured .mjs: the view's boxes are put into it, the other views' kept]
import {createRequire} from 'node:module';
import {existsSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {serve} from './serve.mjs';
import {pixels, boxOf, solid} from './png.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const [root, record, view, measuredFile] = process.argv.slice(2);
const PHONES = ['390x844', '402x742', '430x932'], DPR = 3, r1 = n => Math.round(n * 10) / 10, r3 = n => Math.round(n * 1000) / 1000;
const hex = c => `#${c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
// OKLCH of an sRGB colour: lightness, chroma, hue (degrees).
function oklch([r, g, b]) {
  const lin = v => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {L: r3(L), C: r3(Math.hypot(a, bb)), h: r1(((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360)};
}
const median = list => { const s = list.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
const server = await serve(resolve(root));
const browser = await chromium.launch();
const problems = [], rows = [];
for (const phone of PHONES) {
  const page = await browser.newPage({viewport: {width: 1000, height: 1300}, deviceScaleFactor: DPR});
  page.on('pageerror', e => problems.push(e.message));
  page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
  await page.goto(`${server.url}tools/measure.html?view=${view}&phone=${phone}`);
  await page.waitForFunction(() => window.measureReady, null, {timeout: 30000});
  const error = await page.evaluate(() => window.measureError);
  if (error) { problems.push(`${phone}: ${error}`); await page.close(); continue; }
  const info = await page.evaluate(() => ({stage: window.measureA.stage, people: window.measureA.people, tones: window.measureA.tones}));
  let partsOf = [];
  const shot = async (id, what) => {
    partsOf = await page.evaluate(([who, w]) => window.measureA.only(who, w), [id, what]);
    await page.waitForTimeout(80);
    const im = pixels(await page.screenshot({omitBackground: true, clip: {x: 0, y: 0, width: 1000, height: 1300}}));
    const box = boxOf(im, solid, DPR);
    return {im, box: box ? box.map(v => v - 260) : null};
  };
  for (const [id, p] of Object.entries(info.people)) {
    const figure = await shot(id, 'figure'), head = await shot(id, 'head');
    // A person on a chair that code draws: the body alone, without the chair's parts.
    const body = partsOf.some(name => /^chair/.test(name)) ? await shot(id, 'body') : null;
    const units = box => (box ? box.map((v, i) => r1((v - p.feet[i % 2]) / p.unit)) : null);
    const [W, H] = info.stage, fb = figure.box;
    // The face's skin. Where it is: the same head drawn with no light on it, where its pixels are the skin's own
    // colour. What is drawn there with the room's light on: every such pixel of the lit drawing, on the lamp's side of
    // the face and on the far side (the lamp's side is the half of the head with more of the lamp's edge on it).
    const own = rgb(p.skin), ownLch = oklch(own);
    let skin = null;
    if (p.head.view !== 'back' && head.box) {
      await page.evaluate(who => window.measureA.plain(who, 'head'), id);
      await page.waitForTimeout(80);
      const bare = pixels(await page.screenshot({omitBackground: true, clip: {x: 0, y: 0, width: 1000, height: 1300}}));
      const mid = ((head.box[0] + head.box[2]) / 2 + 260) * DPR, d = head.im.data, q = bare.data, w = head.im.width;
      const lampC = rgb(info.tones.lampBright), near = (i, c, by) => Math.abs(d[i] - c[0]) <= by && Math.abs(d[i + 1] - c[1]) <= by && Math.abs(d[i + 2] - c[2]) <= by;
      const halves = [{px: [], lamp: 0}, {px: [], lamp: 0}];
      for (let y = 0; y < head.im.height; y += 1) for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4, half = halves[x < mid ? 0 : 1];
        if (d[i + 3] >= 250 && near(i, lampC, 14)) half.lamp += 1;
        if (q[i + 3] < 250 || d[i + 3] < 250) continue;
        if (Math.abs(q[i] - own[0]) > 3 || Math.abs(q[i + 1] - own[1]) > 3 || Math.abs(q[i + 2] - own[2]) > 3) continue;
        half.px.push([d[i], d[i + 1], d[i + 2]]);
      }
      const of = half => {
        if (!half.px.length) return null;
        const colour = [0, 1, 2].map(k => median(half.px.map(c => c[k]))), lch = oklch(colour);
        const turned = half.px.filter(c => { const o = oklch(c); return Math.abs(((o.h - ownLch.h + 540) % 360) - 180) > 12; }).length;
        const darker = half.px.filter(c => oklch(c).L < ownLch.L - 0.06).length;
        return {px: half.px.length, colour: hex(colour), lch, hueOffDeg: r1(((lch.h - ownLch.h + 540) % 360) - 180), lightnessOff: r3(lch.L - ownLch.L), chromaOff: r3(lch.C - ownLch.C), shareHueMoved12: r3(turned / half.px.length), shareDarker006: r3(darker / half.px.length)};
      };
      const lampSide = halves[0].lamp >= halves[1].lamp ? 0 : 1;
      skin = {own: p.skin.toUpperCase(), ownLch, lampSide: lampSide === 0 ? 'the picture\'s left' : 'the picture\'s right', lampEdgePx: [halves[0].lamp, halves[1].lamp], lit: of(halves[lampSide]), far: of(halves[1 - lampSide])};
    }
    rows.push({
      id, name: p.name, phone, stage: info.stage, feet: p.feet, unit: p.unit, Z: p.Z,
      figure: {box: fb.map(r1), edges: {left: r1(fb[0]), right: r1(W - fb[2]), top: r1(fb[1]), foot: r1(H - fb[3])}, belowFeetPx: r1(fb[3] - p.feet[1])},
      head: {box: head.box ? head.box.map(r1) : null}, slotBox: p.box,
      ...(body?.box ? {body: {box: body.box.map(r1), edges: {left: r1(body.box[0]), right: r1(W - body.box[2]), top: r1(body.box[1]), foot: r1(H - body.box[3])}}} : {}),
      units: {figure: units(fb), head: units(head.box)}, skin,
    });
  }
  await page.close();
}
await browser.close();
server.close();
// The boxes for the tags' layout: the three stages' measures, averaged.
const table = {};
let spread = 0;
for (const r of rows) (table[r.id] ??= []).push(r.units);
for (const id of Object.keys(table)) {
  const list = table[id], mean = key => list[0][key].map((_, i) => r1(list.reduce((s, u) => s + u[key][i], 0) / list.length));
  for (const key of ['figure', 'head']) for (let i = 0; i < 4; i += 1) spread = Math.max(spread, Math.max(...list.map(u => u[key][i])) - Math.min(...list.map(u => u[key][i])));
  table[id] = {figure: mean('figure'), head: mean('head')};
}
writeFileSync(record, JSON.stringify({what: `Room A view ${view}: each person at their station in the held pose, measured from the drawn pixels on the three stages (stage px; drawing units from the feet)`, view, root, rows, spreadUnits: r1(spread), problems: [...new Set(problems)]}, null, 1));
if (measuredFile && !problems.length) {
  // The other views' boxes stay as the file has them.
  const kept = existsSync(measuredFile) ? {...(await import(`${pathToFileURL(resolve(measuredFile)).href}?${Date.now()}`)).MEASURED} : {};
  kept[view] = table;
  const all = Object.fromEntries(Object.keys(kept).sort().map(v => [v, kept[v]]));
  writeFileSync(measuredFile, `// Written by tools/measure.mjs from the measure of the drawn people: do not edit by hand.
// Each person of views B to E at their station, in the held pose: the figure's box and the head's, from the feet's
// point, in drawing units (x to the picture's right, y down), as measured from the drawn pixels on the three stages.
// The tags' layout keeps clear of these.
// Room A, views B to E: development files.
export const MEASURED = Object.freeze(${JSON.stringify(all)});
`);
}
for (const r of rows) console.log(`${r.name.padEnd(5)} ${r.phone.padEnd(7)} figure ${r.figure.box.join(', ').padEnd(28)} edges L ${String(r.figure.edges.left).padStart(6)} R ${String(r.figure.edges.right).padStart(6)} T ${String(r.figure.edges.top).padStart(6)} foot ${String(r.figure.edges.foot).padStart(6)} | head ${r.head.box?.join(', ')} | slot ${r.slotBox.join(', ')}${r.skin ? ` | skin own ${r.skin.own}, lamp on ${r.skin.lampSide}: lit ${r.skin.lit?.colour} (${r.skin.lit?.px} px, hue ${r.skin.lit?.hueOffDeg}, L ${r.skin.lit?.lightnessOff}, moved ${r.skin.lit?.shareHueMoved12}, darker ${r.skin.lit?.shareDarker006}) far ${r.skin.far?.colour} (${r.skin.far?.px} px, hue ${r.skin.far?.hueOffDeg}, L ${r.skin.far?.lightnessOff}, moved ${r.skin.far?.shareHueMoved12}, darker ${r.skin.far?.shareDarker006})` : ''}`);
console.log(`the stages differ by at most ${spread.toFixed(1)} units`);
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ').slice(0, 2000)}` : 'no errors');
