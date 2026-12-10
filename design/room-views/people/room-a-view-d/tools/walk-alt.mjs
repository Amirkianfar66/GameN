// Room A, views B to E: a walk's path tried with one of its points moved, without changing any file. For each phone
// it says how far the walker's drawings stay inside the stage's foot through the visit, with the path as listed and
// with the point moved; and how near the path's line passes a painted piece that stands on the deck.
// Usage: node tools/walk-alt.mjs <root folder> <view> <crew id> <index of the point> <piece's name in the geo file> <out json or -> <dx,dz> [<dx,dz> ...]
import {createRequire} from 'node:module';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {serve} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [root, view, id, indexArg, pieceName, out, ...moves] = process.argv.slice(2);
const index = Number(indexArg), r2 = n => Math.round(n * 100) / 100, r1 = n => Math.round(n * 10) / 10;
const room = JSON.parse(readFileSync(join(root, 'page/rooms', view, 'room.json'), 'utf8'));
const geo = JSON.parse(readFileSync(join(root, 'page/rooms', view, room.data.geo.file), 'utf8'));
// The piece's outline on the deck: the corners of its solids that touch the deck.
const corners = [];
for (const solid of geo.stations[pieceName].solids) for (const face of solid.faces) for (const [x, y, z] of face) if (Math.abs(y) < 1e-6 && !corners.some(c => c[0] === x && c[1] === z)) corners.push([x, z]);
const toSegment = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t); };
// Two outlines that do not cross: the least distance is from a corner of one to a side of the other.
const apart = (line, shape) => {
  let least = Infinity;
  for (let i = 1; i < line.length; i += 1) for (const c of shape) least = Math.min(least, toSegment(c, line[i - 1], line[i]));
  for (let j = 0; j < shape.length; j += 1) for (const p of line) least = Math.min(least, toSegment(p, shape[j], shape[(j + 1) % shape.length]));
  return least;
};
const server = await serve(resolve(root));
const browser = await chromium.launch();
const tries = [[0, 0], ...moves.map(m => m.split(',').map(Number))], rows = [], problems = [];
let listed = null;
for (const move of tries) {
  const row = {move, phones: {}};
  for (const phone of ['390x844', '402x742', '430x932']) {
    const page = await browser.newPage({viewport: {width: 500, height: 800}});
    page.on('pageerror', e => problems.push(`${phone}: ${e.message}`));
    await page.goto(`${server.url}tools/look.html?view=${view}&phone=${phone}`);
    await page.waitForFunction(() => window.lookReady, null, {timeout: 30000});
    const said = await page.evaluate(([who, i, [dx, dz]]) => {
      const built = window.built, walk = built.walks[who], was = walk.points.map(p => p.slice());
      // The walker is made on the first visit, from the walk as it is then.
      walk.points[i] = [walk.points[i][0] + dx, walk.points[i][1] + dz];
      const points = walk.points.map(p => p.slice());
      const r = window.director.stepTo(who, 'stocked', 0);
      const v = window.director.visits.get(who), H = built.P.SH, W = built.P.W, parts = {};
      v.visit.frames.forEach((f, n) => {
        if (!f.entry || !f.entry.inFrame) return;
        const b = built.where(v.w, f.entry).box, part = parts[f.part] ??= {drawings: 0, past: 0, foot: Infinity, at: -1, left: Infinity, right: Infinity};
        part.drawings += 1;
        if (H - b[3] < 0) part.past += 1;
        if (H - b[3] < part.foot) { part.foot = H - b[3]; part.at = n; }
        part.left = Math.min(part.left, b[0]); part.right = Math.min(part.right, W - b[2]);
      });
      window.director.cancel(who, {atOnce: true});
      walk.points[i] = was[i];
      return {was, points, count: r && r.count, parts};
    }, [id, index, move]);
    listed ??= said.was;
    row.points = said.points;
    row.phones[phone] = Object.fromEntries(Object.entries(said.parts).map(([part, p]) => [part, {drawings: p.drawings, pastTheFoot: p.past, leastFoot: r1(p.foot), atDrawing: p.at, leastLeft: r1(p.left), leastRight: r1(p.right)}]));
    row.drawings = said.count;
    await page.close();
  }
  row.lengthM = r2(row.points.slice(1).reduce((sum, p, k) => sum + Math.hypot(p[0] - row.points[k][0], p[1] - row.points[k][1]), 0));
  row.fromThePieceM = r2(apart(row.points, corners));
  rows.push(row);
}
await browser.close();
server.close();
for (const row of rows) {
  console.log(`${row.move[0] || row.move[1] ? `point ${index} moved ${row.move[0]} m east, ${row.move[1]} m north` : 'the path as listed'}: ${JSON.stringify(row.points)}; ${row.lengthM} m; ${row.drawings} drawings; ${row.fromThePieceM} m from the ${pieceName}'s outline on the deck`);
  for (const [phone, parts] of Object.entries(row.phones)) console.log(`   ${phone}: ` + ['rise', 'there', 'back'].filter(p => parts[p]).map(p => `${p} least foot ${parts[p].leastFoot} (drawing ${parts[p].atDrawing}), past the foot in ${parts[p].pastTheFoot} of ${parts[p].drawings}`).join('; '));
}
console.log(problems.length ? `PROBLEMS: ${problems.join(' | ')}` : 'no errors');
if (out && out !== '-') writeFileSync(out, JSON.stringify({what: `Room A view ${view}: ${id}'s walk tried with point ${index} moved (no file is changed): room inside the stage's foot by part (stage px, the box the name tags use), and how near the path's line passes the ${pieceName}'s outline on the deck (m)`, view, id, index, piece: pieceName, pieceOnTheDeck: corners, listed, rows, problems}, null, 1));
