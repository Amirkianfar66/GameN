// Where a walker's drawn feet and listed point disagree on what hides them: the drawings, with both lists and depths.
// Usage: node hide-diff.mjs <view> <geo json> <occlusion json> <crew id>
import {readFileSync} from 'node:fs';
import {cameraOf} from '../module/room-b-views/camera.mjs';
import {planWalk} from '../module/room-b-views/walker.mjs';
import {furnitureOf} from '../module/room-b-views/furniture.mjs';
const [view, geoFile, occlusionFile, id] = process.argv.slice(2);
const occlusion = JSON.parse(readFileSync(occlusionFile, 'utf8'));
const painted = [...new Set([...(occlusion.bands ?? []), ...(occlusion.capsuleBands ?? [])].flatMap(b => b.stations ?? []))];
const cam = cameraOf(view), furn = furnitureOf(JSON.parse(readFileSync(geoFile, 'utf8')), cam, {painted}), st = cam.stage('390x844');
const r2 = n => Math.round(n * 100) / 100;
const hides = (at, unit, depth) => {
  const box = [at.nx - 40 * unit, at.ny - 243 * unit, at.nx + 40 * unit, at.ny + 3 * unit];
  return furn.nearer(depth).map(({outline, label}) => {
    const xs = outline.map(p => p[0]), ys = outline.map(p => p[1]);
    const w = Math.min(box[2], Math.max(...xs)) - Math.max(box[0], Math.min(...xs)), h = Math.min(box[3], Math.max(...ys)) - Math.max(box[1], Math.min(...ys));
    return {label, w: r2(w * st.f), h: r2(h * st.f)};
  }).filter(s => s.w > 2 && s.h > 2);
};
for (const s of furn.solids) console.log(s.label, 'depth', r2(s.depth[0]), 'to', r2(s.depth[1]), s.painted ? '' : '(not painted)');
for (const way of ['there', 'back']) {
  const plan = planWalk(view, id, way);
  plan.drawings.forEach((d, k) => {
    if (!d.inFrame) return;
    const drawn = hides(d.at, d.at.unit, d.drawnDepth), listed = hides(d.true, d.true.unit, d.depth);
    const a = drawn.map(s => s.label).sort().join('|'), b = listed.map(s => s.label).sort().join('|');
    if (a !== b) console.log(way, 'drawing', k + 1, 'm', r2(d.m), 'drawn depth', r2(d.drawnDepth), 'listed depth', r2(d.depth), '\n   drawn:', JSON.stringify(drawn), '\n   listed:', JSON.stringify(listed), '\n   feet drawn', [r2(st.cx + st.f * d.at.nx), r2(st.hy + st.f * d.at.ny)], 'listed', [r2(st.cx + st.f * d.true.nx), r2(st.hy + st.f * d.true.ny)], 'points', d.drawnPoint.map(r2), d.point.map(r2));
  });
}
