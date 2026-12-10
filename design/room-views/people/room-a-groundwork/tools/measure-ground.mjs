// Room A groundwork: measures each person at their station from the drawing itself, on the three stages. The person's
// own layers are captured alone on a clear ground, with room round the stage so that what passes its edge is still
// measured, and the drawn pixels' box is read.
//   - the box on the stage (px), and how far it is from each edge of the frame (a negative number is cut off);
//   - how wide it is in the room, at the spot's depth (m), and how far it reaches each side of the spot;
//   - the same for what the station keeps while the person is away.
// Usage: node measure-ground.mjs <record json> [ids] [views] [frozen root]
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {serve} from './serve.mjs';
import {pixels, boxOf, solid} from './png.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const [record, idsArg = 'c3,c1', viewsArg = '', rootArg = ''] = process.argv.slice(2);
const SEEN = {c3: ['A', 'B', 'D'], c1: ['B', 'C', 'D']}, NAMES = {c3: 'Lyra', c1: 'Vega'}, PHONES = ['390x844', '402x742', '430x932'], DPR = 3, U = 239.7 / 1.72;
const r1 = n => Math.round(n * 10) / 10, r2 = n => Math.round(n * 100) / 100;
const server = await serve(rootArg ? resolve(rootArg) : resolve(import.meta.dirname, '..'));
const browser = await chromium.launch();
const problems = [], rows = [];
for (const id of idsArg.split(',')) for (const view of (viewsArg ? viewsArg.split(',') : SEEN[id])) for (const phone of PHONES) {
  const page = await browser.newPage({viewport: {width: 1000, height: 1300}, deviceScaleFactor: DPR});
  page.on('pageerror', e => problems.push(e.message));
  page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
  await page.goto(`${server.url}tools/measure.html`);
  await page.waitForFunction(() => window.measure);
  const info = await page.evaluate(([v, who, p]) => window.measure.mount(v, who, p), [view, id, phone]);
  const shot = async what => {
    await page.evaluate(w => window.measure.only(w), what);
    await page.waitForTimeout(60);
    const box = boxOf(pixels(await page.screenshot({omitBackground: true, clip: {x: 0, y: 0, width: 1000, height: 1300}})), solid, DPR);
    return box ? box.map(v => v - 260) : null;
  };
  const row = box => {
    if (!box) return null;
    const [W, H] = info.stage, perM = info.unit * U;
    return {box: box.map(r1), edges: {left: r1(box[0]), right: r1(W - box[2]), top: r1(box[1]), foot: r1(H - box[3])}, acrossM: r2((box[2] - box[0]) / perM), leftOfSpotM: r2((info.feet[0] - box[0]) / perM), rightOfSpotM: r2((box[2] - info.feet[0]) / perM), tallM: r2((info.feet[1] - box[1]) / perM), belowFeetPx: r1(box[3] - info.feet[1])};
  };
  await page.evaluate(() => window.measure.home());
  const figureBox = await shot('figure'), headBox = await shot('head'), figure = row(figureBox);
  // The same boxes from the feet's point, in drawing units: what the tags' layout is given.
  const units = box => (box ? box.map((v, i) => Math.round(((v - info.feet[i % 2]) / info.unit) * 10) / 10) : null);
  await page.evaluate(() => window.measure.away());
  const kept = row(await shot('kept'));
  rows.push({id, name: NAMES[id], view, phone, stage: info.stage, feet: info.feet.map(r1), unit: r2(info.unit * 1000) / 1000, depthM: r2(info.depth), seenDeg: r1(info.angle), figure, kept, units: {figure: units(figureBox), head: units(headBox)}, headBox: headBox ? headBox.map(r1) : null});
  await page.close();
}
await browser.close();
server.close();
writeFileSync(record, JSON.stringify({what: 'Room A groundwork: each person at their station, measured from the drawn pixels on the three stages (px on the stage; m in the room at the spot\'s depth)', page: rootArg || 'the working copy', rows, problems: [...new Set(problems)]}, null, 1));
for (const r of rows) {
  const f = r.figure;
  console.log(`${r.name} ${r.view} ${r.phone.padEnd(7)} box ${f.box.join(', ').padEnd(30)} edges L ${String(f.edges.left).padStart(6)} R ${String(f.edges.right).padStart(6)} T ${String(f.edges.top).padStart(6)} foot ${String(f.edges.foot).padStart(6)}  across ${f.acrossM} m (${f.leftOfSpotM} left, ${f.rightOfSpotM} right of the spot), ${f.tallM} m tall${r.kept ? `  | kept: L ${r.kept.edges.left} R ${r.kept.edges.right} foot ${r.kept.edges.foot}` : ''}`);
}
console.log(problems.length ? `PROBLEMS: ${[...new Set(problems)].join(' | ')}` : 'no errors');
