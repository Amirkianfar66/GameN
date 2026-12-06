// Room A, views B to E: a walker's drawn feet against a painted piece that stands on the deck, through a whole visit
// (the Lead, 30 November 2026: in no drawing do Vega's drawn feet overlap the toolbox's outline on the deck).
// Each drawing's two feet are taken where the picture has them: the ground point under each ankle as the drawing is
// placed on the stage, taken back to the deck through the view's camera. A boot's print on the deck is the sole as
// the crew's figure draws it (19.8 drawing units ahead of the ankle, 8.6 behind, 8.6 to each side), turned the way
// the walker faces; for a drawing that is not of the walk itself (getting up, at the food unit) it is a circle of
// the sole's longest reach, which holds every way a boot can point. The piece's outline is the corners of its solids
// that touch the deck (the view's geo file). Both are on the deck, so what does not overlap there does not overlap
// in the picture on any stage.
// Usage: node tools/feet-clear.mjs <root folder> <view> <crew id> <piece's name in the geo file> <out json or -> [kind]
import {createRequire} from 'node:module';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, id, pieceName, out = '-', kind = 'stocked'] = process.argv.slice(2);
const r3 = n => Math.round(n * 1000) / 1000, r1 = n => Math.round(n * 10) / 10;
const room = JSON.parse(readFileSync(join(root, 'page/rooms', view, 'room.json'), 'utf8'));
const geo = JSON.parse(readFileSync(join(root, 'page/rooms', view, room.data.geo.file), 'utf8'));
const outline = [];
for (const solid of geo.stations[pieceName].solids) for (const face of solid.faces) for (const [x, y, z] of face) if (Math.abs(y) < 1e-6 && !outline.some(c => c[0] === x && c[1] === z)) outline.push([x, z]);
// The corners in order round the outline (they are given face by face): by the angle about their middle.
const mid = [outline.reduce((s, p) => s + p[0], 0) / outline.length, outline.reduce((s, p) => s + p[1], 0) / outline.length];
outline.sort((a, b) => Math.atan2(a[1] - mid[1], a[0] - mid[0]) - Math.atan2(b[1] - mid[1], b[0] - mid[0]));
const toSegment = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t); };
const inside = (p, shape) => { let sign = 0; for (let i = 0; i < shape.length; i += 1) { const a = shape[i], b = shape[(i + 1) % shape.length], c = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); if (Math.abs(c) < 1e-12) continue; if (sign && Math.sign(c) !== sign) return false; sign = Math.sign(c); } return true; };
const crosses = (a, b, c, d) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b); };
/** Two convex outlines: whether they overlap, and how far apart they are where they do not. */
function against(print, shape) {
  let overlap = print.some(p => inside(p, shape)) || shape.some(p => inside(p, print));
  for (let i = 0; i < print.length && !overlap; i += 1) for (let j = 0; j < shape.length; j += 1) if (crosses(print[i], print[(i + 1) % print.length], shape[j], shape[(j + 1) % shape.length])) { overlap = true; break; }
  let least = Infinity;
  for (let i = 0; i < print.length; i += 1) for (const c of shape) least = Math.min(least, toSegment(c, print[i], print[(i + 1) % print.length]));
  for (let j = 0; j < shape.length; j += 1) for (const p of print) least = Math.min(least, toSegment(p, shape[j], shape[(j + 1) % shape.length]));
  return {overlap, apart: overlap ? 0 : least};
}
const server = await serve(resolve(root));
const browser = await chromium.launch();
const problems = [], phones = {};
for (const phone of ['390x844', '402x742', '430x932']) {
  const page = await browser.newPage({viewport: {width: 500, height: 800}});
  page.on('pageerror', e => problems.push(`${phone}: ${e.message}`));
  await page.goto(`${server.url}tools/look.html?view=${view}&phone=${phone}`);
  await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
  phones[phone] = await page.evaluate(async ([view, who, what, ph]) => {
    const {cameraOf} = await import('/page/people/room-b-views/camera.mjs');
    const {UNITS_PER_METRE: U} = await import('/page/people/room-b-people/turn.mjs');
    const cam = cameraOf(view), st = cam.stage(ph), d = window.director;
    if (!d.stepTo(who, what, 0)) return null;
    const v = d.visits.get(who), rad = a => (a * Math.PI) / 180, rows = [];
    v.visit.frames.forEach((f, n) => {
      const e = f.entry;
      if (!e || !e.inFrame) return;
      const feet = ['R', 'L'].map(side => {
        // The ground point under the ankle, as the drawing has it on a stage of focal length 1; then on the deck.
        const nx = e.at.nx - e.at.unit * (e.feet[side].x - 62), ny = e.at.ny + e.at.unit * e.feet[side].y, depth = cam.eye / ny, at = cam.roomAt({across: nx * depth, depth});
        let print;
        if (e.kind === 'walk' && Number.isFinite(e.faces)) {
          const fwd = [Math.sin(rad(e.faces)), Math.cos(rad(e.faces))], right = [fwd[1], -fwd[0]], p = (a, s) => [at[0] + (fwd[0] * a + right[0] * s) / U, at[1] + (fwd[1] * a + right[1] * s) / U];
          print = [p(19.8, -8.6), p(19.8, 8.6), p(-8.6, 8.6), p(-8.6, -8.6)];
        } else print = Array.from({length: 16}, (_, k) => [at[0] + (19.8 / U) * Math.cos((k * Math.PI) / 8), at[1] + (19.8 / U) * Math.sin((k * Math.PI) / 8)]);
        return {side, at, print, up: e.feet[side].up ?? 0};
      });
      rows.push({n, part: f.part, key: e.key, walk: e.kind === 'walk', feet});
    });
    d.cancel(who, {atOnce: true});
    return {rows, stage: st, eye: cam.eye, points: window.built.walks[who].points};
  }, [view, id, kind, phone]);
  await page.close();
}
await browser.close();
server.close();
const first = phones['390x844'];
if (!first) { console.log('no visit'); process.exit(1); }
// The feet are where the plan has them: the same on every stage.
let spread = 0;
for (const [phone, p] of Object.entries(phones)) {
  if (p.rows.length !== first.rows.length) { problems.push(`${phone}: ${p.rows.length} drawings show, ${first.rows.length} on the 390 stage`); continue; }
  p.rows.forEach((row, k) => row.feet.forEach((f, j) => { spread = Math.max(spread, Math.hypot(f.at[0] - first.rows[k].feet[j].at[0], f.at[1] - first.rows[k].feet[j].at[1])); }));
}
if (spread > 0.0005) problems.push(`the feet's places on the deck differ by ${spread} m between the stages`);
const rows = first.rows.map(row => {
  const feet = row.feet.map(f => ({side: f.side, at: f.at.map(r3), up: r1(f.up), ...against(f.print, outline)}));
  return {drawing: row.n, part: row.part, key: row.key, print: row.walk ? 'sole' : 'circle', feet: feet.map(f => ({side: f.side, at: f.at, lifted: f.up, overlap: f.overlap, apartM: r3(f.apart)})), overlap: feet.some(f => f.overlap), apartM: r3(Math.min(...feet.map(f => f.apart)))};
});
const overlaps = rows.filter(r => r.overlap), nearest = rows.reduce((m, r) => (!m || r.apartM < m.apartM ? r : m), null);
const px = Object.fromEntries(Object.entries(phones).map(([phone, p]) => [phone, {stage: [p.stage.width, p.stage.height], focal: r1(p.stage.f)}]));
const record = {what: `Room A view ${view}: ${id}'s drawn feet against the ${pieceName}'s outline on the deck, in every drawing of the ${kind} visit that shows (room metres: x east, z north). A boot's print is the sole as the figure draws it, about the ground point under the ankle as the drawing is placed; a drawing not of the walk itself has a circle of the sole's longest reach.`,
  view, id, kind, piece: pieceName, outline: outline.map(p => p.map(r3)), walk: first.points, drawings: rows.length, overlaps: overlaps.map(r => r.drawing), nearest: {drawing: nearest.drawing, part: nearest.part, apartM: nearest.apartM, feet: nearest.feet}, spreadBetweenStagesM: Number(spread.toExponential(2)), stages: px, rows, problems};
console.log(`${id}, view ${view}, the ${kind} visit: ${rows.length} drawings; the feet overlap the ${pieceName}'s outline on the deck in ${overlaps.length}${overlaps.length ? ` (${overlaps.map(r => r.drawing).join(', ')})` : ''}; the nearest a boot's print comes is ${nearest.apartM} m (drawing ${nearest.drawing}, ${nearest.part})`);
console.log(`the feet's places on the deck are the same on the three stages within ${spread.toExponential(1)} m`);
console.log(problems.length ? `PROBLEMS: ${problems.join(' | ')}` : 'no errors');
if (out !== '-') writeFileSync(out, JSON.stringify(record, null, 1));
